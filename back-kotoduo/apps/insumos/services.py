"""Cálculo de reposición mínima sugerida según órdenes activas en cola.

    demanda   = Σ (orden.cantidad × consumo_por_unidad) de las órdenes activas
                (PENDIENTE_DISENO o EN_PRODUCCION) cuya plantilla consume el insumo
                y cuya etapa consumidora aún no está COMPLETADA.
    sugerida  = max(0, demanda − stock_actual)
"""
from decimal import Decimal

from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.auditoria.services import registrar
from apps.core.exceptions import Conflict
from apps.insumos.models import AlertaInsumo, EstadoAlerta, Insumo
from apps.ordenes.models import EstadoEtapa, EstadoGeneral, OrdenTrabajo

DOS_DECIMALES = Decimal("0.01")
ESTADOS_ACTIVOS = [EstadoGeneral.PENDIENTE_DISENO, EstadoGeneral.EN_PRODUCCION]


def calcular_reposicion(insumo: Insumo) -> dict:
    desglose = []
    demanda = Decimal("0")
    for consumo in insumo.consumos.select_related("plantilla", "area"):
        ordenes = OrdenTrabajo.objects.filter(
            plantilla=consumo.plantilla,
            estado_general__in=ESTADOS_ACTIVOS,
            etapas__area=consumo.area,
            etapas__estado_etapa__in=[EstadoEtapa.PENDIENTE, EstadoEtapa.EN_PROCESO],
        ).distinct()
        for orden in ordenes:
            cantidad = (Decimal(orden.cantidad) * consumo.cantidad_por_unidad).quantize(DOS_DECIMALES)
            demanda += cantidad
            desglose.append({
                "orden": orden.codigo_ot,
                "cliente": orden.cliente,
                "unidades": orden.cantidad,
                "consumo_por_unidad": float(consumo.cantidad_por_unidad),
                "consumo_estimado": float(cantidad),
            })
    sugerida = max(Decimal("0"), demanda - insumo.stock_actual).quantize(DOS_DECIMALES)
    return {
        "demanda_cola": demanda.quantize(DOS_DECIMALES),
        "stock_actual": insumo.stock_actual,
        "cantidad_sugerida": sugerida,
        "desglose": desglose,
    }


def reportar_alerta(*, usuario, insumo: Insumo, area, nivel: str, nota: str = "", ip=None) -> AlertaInsumo:
    if area is None:
        raise ValidationError({"area": "Indica el área que reporta."})
    calculo = calcular_reposicion(insumo)
    alerta = AlertaInsumo.objects.create(
        insumo=insumo, area=area, nivel=nivel, nota=nota or "", reportada_por=usuario,
        cantidad_sugerida=calculo["cantidad_sugerida"],
    )
    registrar(usuario, "ALERTA_INSUMO_REPORTADA", ip=ip,
              detalle=f"{insumo.nombre} nivel {nivel} desde {area.nombre}. Sugerida: {calculo['cantidad_sugerida']} {insumo.unidad}.")
    return alerta


@transaction.atomic
def marcar_comprada(alerta: AlertaInsumo, usuario, cantidad: Decimal | None = None, ip=None) -> AlertaInsumo:
    alerta = AlertaInsumo.objects.select_for_update().select_related("insumo").get(pk=alerta.pk)
    if alerta.estado == EstadoAlerta.COMPRADA:
        raise Conflict("La alerta ya fue marcada como comprada.")
    if cantidad is None:
        cantidad = calcular_reposicion(alerta.insumo)["cantidad_sugerida"] or alerta.cantidad_sugerida
    if cantidad <= 0:
        raise ValidationError({"cantidad": "Debe ser mayor a 0."})
    alerta.estado = EstadoAlerta.COMPRADA
    alerta.comprada_por = usuario
    alerta.comprada_en = timezone.now()
    alerta.cantidad_comprada = cantidad
    alerta.save()
    insumo = Insumo.objects.select_for_update().get(pk=alerta.insumo_id)
    insumo.stock_actual = insumo.stock_actual + cantidad
    insumo.save(update_fields=["stock_actual"])
    registrar(usuario, "ALERTA_INSUMO_COMPRADA", ip=ip,
              detalle=f"{insumo.nombre}: +{cantidad} {insumo.unidad}; stock ahora {insumo.stock_actual}.")
    return alerta
