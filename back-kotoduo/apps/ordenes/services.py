"""Reglas de negocio de órdenes: creación, Quality Gate, avance de etapas, semáforo."""
from datetime import timedelta

from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied, ValidationError

from apps.auditoria.services import registrar
from apps.core.exceptions import Conflict
from apps.core.permissions import ADMIN, OPERARIO, VENDEDOR, nombre_rol
from apps.ordenes import archivos, storage
from apps.ordenes.models import (
    DisenoArte, EstadoArte, EstadoEtapa, EstadoGeneral, EtapaOrden, OrdenTrabajo,
)


# --------------------------------------------------------------------------- #
# Archivos
# --------------------------------------------------------------------------- #
def procesar_arte_subida(archivo, usuario, ip=None) -> dict:
    """Valida (413/415) y sube el arte. Devuelve los metadatos para ``DisenoArte``."""
    try:
        valido = archivos.validar_archivo(archivo)
    except Exception as exc:
        registrar(usuario, "ARCHIVO_RECHAZADO", ip=ip,
                  detalle=f"nombre={getattr(archivo, 'name', '?')} motivo={getattr(exc, 'detail', exc)}")
        raise
    destino = storage.subir_arte(valido.contenido, valido.nombre, valido.mime)
    return {
        **destino,
        "nombre_archivo": valido.nombre,
        "mime_type": valido.mime,
        "tamano_bytes": valido.tamano,
    }


# --------------------------------------------------------------------------- #
# Consultas auxiliares (trabajan sobre etapas ya prefetcheadas si existen)
# --------------------------------------------------------------------------- #
def etapas_ordenadas(orden) -> list[EtapaOrden]:
    return sorted(orden.etapas.all(), key=lambda e: e.secuencia)


def etapa_actual(orden) -> EtapaOrden | None:
    """Primera etapa no completada (None si la orden terminó)."""
    for etapa in etapas_ordenadas(orden):
        if etapa.estado_etapa != EstadoEtapa.COMPLETADA:
            return etapa
    return None


def calcular_semaforo(orden, ahora=None) -> str:
    """A_TIEMPO / EN_RIESGO / ATRASADO / COMPLETADA según tiempos de ciclo vs estándar y entrega."""
    if orden.estado_general == EstadoGeneral.FINALIZADA:
        return "COMPLETADA"
    ahora = ahora or timezone.now()
    nivel = 0  # 0 verde, 1 amarillo, 2 rojo

    if orden.fecha_entrega:
        hoy = ahora.date()
        if orden.fecha_entrega < hoy:
            nivel = 2
        elif orden.fecha_entrega <= hoy + timedelta(days=1):
            nivel = max(nivel, 1)

    etapa = etapa_actual(orden)
    if etapa and etapa.estado_etapa == EstadoEtapa.EN_PROCESO and etapa.inicio_ts:
        transcurrido = (ahora - etapa.inicio_ts).total_seconds() / 60
        ratio = transcurrido / max(etapa.tiempo_estandar_min, 1)
        if ratio > 1.5:
            nivel = 2
        elif ratio > 1.0:
            nivel = max(nivel, 1)

    return ("A_TIEMPO", "EN_RIESGO", "ATRASADO")[nivel]


# --------------------------------------------------------------------------- #
# Creación
# --------------------------------------------------------------------------- #
def _siguiente_codigo() -> str:
    maximo = 0
    for codigo in OrdenTrabajo.objects.values_list("codigo_ot", flat=True):
        try:
            maximo = max(maximo, int(codigo.split("-", 1)[1]))
        except (IndexError, ValueError):
            continue
    return f"OT-{maximo + 1:03d}"


def crear_orden(*, creador, cliente, cantidad, plantilla, fecha_entrega=None, notas="",
                arte_meta: dict, ip=None) -> OrdenTrabajo:
    if cantidad is None or int(cantidad) <= 0:
        raise ValidationError({"cantidad": "Debe ser un entero mayor a 0."})

    for intento in range(3):
        try:
            with transaction.atomic():
                orden = OrdenTrabajo.objects.create(
                    codigo_ot=_siguiente_codigo(), cliente=cliente.strip(), cantidad=int(cantidad),
                    plantilla=plantilla, creador=creador, fecha_entrega=fecha_entrega,
                    notas_tecnicas=notas or "",
                )
                DisenoArte.objects.create(orden=orden, subido_por=creador, **arte_meta)
                EtapaOrden.objects.bulk_create([
                    EtapaOrden(orden=orden, area=pe.area, secuencia=pe.secuencia,
                               tiempo_estandar_min=pe.tiempo_estandar_min)
                    for pe in plantilla.etapas.select_related("area").order_by("secuencia")
                ])
            break
        except IntegrityError:
            if intento == 2:
                raise
    registrar(creador, "ORDEN_CREADA", orden=orden, ip=ip,
              detalle=f"{plantilla.nombre} x{orden.cantidad} para {orden.cliente}. Arte PENDIENTE.")
    return orden


# --------------------------------------------------------------------------- #
# Quality Gate
# --------------------------------------------------------------------------- #
def aprobar_arte(orden, revisor, ip=None) -> OrdenTrabajo:
    ahora = timezone.now()
    with transaction.atomic():
        orden = OrdenTrabajo.objects.select_for_update().get(pk=orden.pk)
        arte = DisenoArte.objects.select_for_update().get(orden=orden)
        if arte.estado_aprobacion != EstadoArte.PENDIENTE:
            raise Conflict("El arte no está pendiente de revisión.")
        arte.estado_aprobacion = EstadoArte.APROBADO
        arte.observacion_rechazo = ""
        arte.revisado_por = revisor
        arte.revisado_en = ahora
        arte.save()
        orden.estado_general = EstadoGeneral.EN_PRODUCCION
        orden.save(update_fields=["estado_general", "updated_at"])
        primera = etapa_actual(orden)
        if primera and primera.estado_etapa == EstadoEtapa.PENDIENTE:
            primera.estado_etapa = EstadoEtapa.EN_PROCESO
            primera.inicio_ts = ahora
            primera.save(update_fields=["estado_etapa", "inicio_ts"])
    registrar(revisor, "ARTE_APROBADO", orden=orden, ip=ip,
              detalle=f"Arte {arte.nombre_archivo} aprobado; orden desbloqueada para taller.")
    return orden


def rechazar_arte(orden, revisor, observacion: str, ip=None) -> OrdenTrabajo:
    observacion = (observacion or "").strip()
    if len(observacion) < 10:
        raise ValidationError({"observacion_rechazo": "Debe tener al menos 10 caracteres."})
    with transaction.atomic():
        orden = OrdenTrabajo.objects.select_for_update().get(pk=orden.pk)
        arte = DisenoArte.objects.select_for_update().get(orden=orden)
        if arte.estado_aprobacion != EstadoArte.PENDIENTE:
            raise Conflict("El arte no está pendiente de revisión.")
        arte.estado_aprobacion = EstadoArte.RECHAZADO
        arte.observacion_rechazo = observacion
        arte.revisado_por = revisor
        arte.revisado_en = timezone.now()
        arte.save()
        orden.estado_general = EstadoGeneral.DISENO_RECHAZADO
        orden.save(update_fields=["estado_general", "updated_at"])
    registrar(revisor, "ARTE_RECHAZADO", orden=orden, ip=ip, detalle=f"Motivo: {observacion}")
    return orden


def reemplazar_arte(orden, usuario, arte_meta: dict, ip=None) -> OrdenTrabajo:
    with transaction.atomic():
        orden = OrdenTrabajo.objects.select_for_update().get(pk=orden.pk)
        arte = DisenoArte.objects.select_for_update().get(orden=orden)
        if arte.estado_aprobacion == EstadoArte.APROBADO:
            raise Conflict("El arte ya fue aprobado; no puede reemplazarse.")
        for campo, valor in arte_meta.items():
            setattr(arte, campo, valor)
        arte.estado_aprobacion = EstadoArte.PENDIENTE
        arte.observacion_rechazo = ""
        arte.subido_por = usuario
        arte.revisado_por = None
        arte.revisado_en = None
        arte.save()
        orden.estado_general = EstadoGeneral.PENDIENTE_DISENO
        orden.save(update_fields=["estado_general", "updated_at"])
    registrar(usuario, "ARTE_REEMPLAZADO", orden=orden, ip=ip,
              detalle=f"Nuevo archivo {arte_meta.get('nombre_archivo')}; vuelve a PENDIENTE.")
    return orden


# --------------------------------------------------------------------------- #
# Avance de etapa (RBAC + BOLA + Quality Gate)
# --------------------------------------------------------------------------- #
class _BloqueoAvance(Exception):
    def __init__(self, exc, accion: str, orden, detalle: str):
        self.exc = exc
        self.accion = accion
        self.orden = orden
        self.detalle = detalle


def avanzar_etapa(orden, usuario, ip=None) -> OrdenTrabajo:
    rol = nombre_rol(usuario)
    if rol not in (OPERARIO, ADMIN):
        raise PermissionDenied("Tu rol no puede avanzar etapas.")

    ahora = timezone.now()
    try:
        with transaction.atomic():
            orden = OrdenTrabajo.objects.select_for_update().get(pk=orden.pk)
            actual = etapa_actual(orden)
            if actual is None:
                raise Conflict("La orden ya está finalizada.")

            # BOLA: un operario solo opera sobre la etapa activa de SU área.
            if rol == OPERARIO and usuario.area_id != actual.area_id:
                raise _BloqueoAvance(
                    PermissionDenied("Esta orden no está activa en tu área."),
                    "ACCESO_DENEGADO_403",
                    orden,
                    f"Operario de {usuario.area.nombre if usuario.area_id else 'sin área'} "
                    f"intentó avanzar etapa de {actual.area.nombre}.",
                )

            # Quality Gate: sin arte APROBADO no hay producción.
            arte = DisenoArte.objects.filter(orden=orden).first()
            if arte is None or arte.estado_aprobacion != EstadoArte.APROBADO:
                estado = arte.estado_aprobacion if arte else "SIN_ARTE"
                raise _BloqueoAvance(
                    Conflict(f"Quality Gate: el arte está {estado}. No se permite avanzar sin arte APROBADO."),
                    "AVANCE_BLOQUEADO_409",
                    orden,
                    f"Quality Gate: arte en estado {estado}; avance rechazado.",
                )

            if actual.inicio_ts is None:
                actual.inicio_ts = ahora
            actual.estado_etapa = EstadoEtapa.COMPLETADA
            actual.fin_ts = ahora
            actual.completada_por = usuario
            actual.save()

            siguiente = next((e for e in etapas_ordenadas(orden) if e.secuencia > actual.secuencia), None)
            if siguiente:
                siguiente.estado_etapa = EstadoEtapa.EN_PROCESO
                siguiente.inicio_ts = ahora
                siguiente.save(update_fields=["estado_etapa", "inicio_ts"])
            else:
                orden.estado_general = EstadoGeneral.FINALIZADA
                orden.save(update_fields=["estado_general", "updated_at"])
    except _BloqueoAvance as bloqueo:
        # Se registra fuera de transaction.atomic() para que el rollback no borre el log de seguridad.
        registrar(usuario, bloqueo.accion, orden=bloqueo.orden, ip=ip, detalle=bloqueo.detalle)
        raise bloqueo.exc

    minutos = round((actual.fin_ts - actual.inicio_ts).total_seconds() / 60, 1)
    if siguiente:
        registrar(usuario, "ETAPA_FINALIZADA", orden=orden, ip=ip,
                  detalle=f"{actual.area.nombre} completada ({minutos} min). Avanza a {siguiente.area.nombre}.")
    else:
        registrar(usuario, "ORDEN_FINALIZADA", orden=orden, ip=ip,
                  detalle=f"Etapa final {actual.area.nombre} completada ({minutos} min).")
    return orden
