"""Datos iniciales anonimizados: 1 Admin, 1 Vendedor, 3 Operarios, 4 Plantillas, 10 Órdenes.

Uso:  python manage.py seed            (idempotente: no duplica)
      python manage.py seed --reset    (borra datos de dominio y vuelve a crear)
"""
import os
from datetime import timedelta
from xml.sax.saxutils import escape

from django.conf import settings
from django.core.management.base import BaseCommand
from django.db import connection, transaction
from django.utils import timezone
from pathlib import Path

from apps.accounts.models import Area, Rol, Usuario
from apps.core.catalogos import crear_catalogos
from apps.insumos import services as insumos_services
from apps.insumos.models import AlertaInsumo, Insumo
from apps.ordenes import services
from apps.ordenes.models import EstadoEtapa, OrdenTrabajo, PlantillaProducto

PASSWORD_DEMO = os.environ.get("SEED_PASSWORD", "Kotoduo2026!")

USUARIOS = [
    ("admin@kotoduo.test", "Administrador Demo", "ADMIN", None),
    ("vendedor@kotoduo.test", "Vendedor Demo", "VENDEDOR", None),
    ("operario.corte@kotoduo.test", "Operario Corte Demo", "OPERARIO", "CORTE"),
    ("operario.sublimacion@kotoduo.test", "Operario Sublimación Demo", "OPERARIO", "SUBLIMACION"),
    ("operario.bordado@kotoduo.test", "Operario Bordado Demo", "OPERARIO", "BORDADO"),
]

# (cliente, plantilla, cantidad, arte, etapas_completadas, entrega_en_dias, min_en_etapa_actual)
ORDENES = [
    ("Club Deportivo Ejemplo", "CONFECCION", 45, "APROBADO", 1, 4, 40),
    ("Minera Cliente Uno SpA", "BORDADO", 120, "PENDIENTE", 0, 2, 0),
    ("Corporación Maratón Demo", "ESTAMPADO", 80, "APROBADO", 0, 5, 20),
    ("Constructora Cliente Dos", "LETREROS", 15, "RECHAZADO", 0, 1, 0),
    ("Colegio Ejemplo Norte", "CONFECCION", 60, "PENDIENTE", 0, 9, 0),
    ("Agroindustrial Cliente Tres", "BORDADO", 200, "APROBADO", 1, 3, 150),
    ("Gimnasio Ejemplo Sur", "ESTAMPADO", 35, "APROBADO", 2, 1, 10),
    ("Municipalidad Demo", "LETREROS", 8, "PENDIENTE", 0, 6, 0),
    ("Panadería Cliente Cuatro", "BORDADO", 40, "APROBADO", 4, -2, 0),
    ("Transportes Cliente Cinco", "CONFECCION", 100, "APROBADO", 0, 3, 400),
]


def _svg_placeholder(codigo: str, cliente: str) -> bytes:
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500">'
        '<rect width="800" height="500" fill="#0F172A"/>'
        '<rect x="20" y="20" width="760" height="460" fill="none" stroke="#C2410C" stroke-width="4" stroke-dasharray="14 8"/>'
        f'<text x="400" y="220" fill="#F8FAFC" font-size="44" font-family="Arial" font-weight="bold" text-anchor="middle">{escape(cliente)}</text>'
        f'<text x="400" y="290" fill="#FDBA74" font-size="30" font-family="monospace" text-anchor="middle">{escape(codigo)} · ARTE DEMO</text>'
        "</svg>"
    ).encode("utf-8")


def _reescribir_tiempos(orden: OrdenTrabajo, minutos_en_actual: int) -> None:
    """Ajusta timestamps para que el semáforo y los promedios muestren datos realistas."""
    ahora = timezone.now()
    etapas = list(orden.etapas.order_by("secuencia"))
    completadas = [e for e in etapas if e.estado_etapa == EstadoEtapa.COMPLETADA]
    total = sum(int(e.tiempo_estandar_min * 1.1) for e in completadas)
    cursor = ahora - timedelta(minutes=minutos_en_actual + total)
    for e in completadas:
        e.inicio_ts = cursor
        cursor = cursor + timedelta(minutes=int(e.tiempo_estandar_min * 1.1))
        e.fin_ts = cursor
        e.save(update_fields=["inicio_ts", "fin_ts"])
    for e in etapas:
        if e.estado_etapa == EstadoEtapa.EN_PROCESO:
            e.inicio_ts = ahora - timedelta(minutes=minutos_en_actual)
            e.save(update_fields=["inicio_ts"])


class Command(BaseCommand):
    help = "Carga datos iniciales anonimizados (1 Admin, 1 Vendedor, 3 Operarios, 4 Plantillas, 10 Órdenes)."

    def add_arguments(self, parser):
        parser.add_argument("--reset", action="store_true", help="Borra los datos de dominio antes de sembrar.")

    def _reset(self):
        from django.core.management import call_command
        call_command("flush", interactive=False, verbosity=0)  # SQL directo: respeta la inmutabilidad del ORM

    @transaction.atomic
    def _sembrar(self):
        crear_catalogos()
        usuarios = {}
        for email, nombre, rol, area in USUARIOS:
            u = Usuario.objects.filter(email=email).first()
            if u is None:
                u = Usuario.objects.create_user(
                    email=email, password=PASSWORD_DEMO, nombre=nombre,
                    rol=Rol.objects.get(nombre=rol),
                    area=Area.objects.get(nombre=area) if area else None,
                )
            usuarios[email] = u
        admin, vendedor = usuarios["admin@kotoduo.test"], usuarios["vendedor@kotoduo.test"]

        if OrdenTrabajo.objects.exists():
            self.stdout.write("Ya existen órdenes: se omite la creación (usa --reset para recrear).")
            return

        carpeta = Path(settings.MEDIA_ROOT) / "artes" / "seed"
        carpeta.mkdir(parents=True, exist_ok=True)
        hoy = timezone.now().date()

        for cliente, pcodigo, cantidad, arte, avance, dias, minutos in ORDENES:
            plantilla = PlantillaProducto.objects.get(codigo=pcodigo)
            proximo = OrdenTrabajo.objects.count() + 1
            codigo = f"OT-{proximo:03d}"
            nombre_arch = f"arte_{codigo.lower()}.svg"
            contenido = _svg_placeholder(codigo, cliente)
            (carpeta / nombre_arch).write_bytes(contenido)
            meta = {
                "sanity_asset_id": f"seed-{codigo.lower()}",
                "url_cdn": f"{settings.MEDIA_URL}artes/seed/{nombre_arch}",
                "almacenamiento": "LOCAL",
                "nombre_archivo": nombre_arch,
                "mime_type": "image/svg+xml",
                "tamano_bytes": len(contenido),
            }
            orden = services.crear_orden(
                creador=vendedor, cliente=cliente, cantidad=cantidad, plantilla=plantilla,
                fecha_entrega=hoy + timedelta(days=dias), arte_meta=meta,
            )
            if arte == "APROBADO":
                services.aprobar_arte(orden, admin)
                for _ in range(avance):
                    orden = OrdenTrabajo.objects.get(pk=orden.pk)
                    actual = services.etapa_actual(orden)
                    operario = next(
                        (u for u in usuarios.values() if u.area_id == actual.area_id), admin
                    )
                    services.avanzar_etapa(orden, operario)
                orden = OrdenTrabajo.objects.get(pk=orden.pk)
                _reescribir_tiempos(orden, minutos)
            elif arte == "RECHAZADO":
                services.rechazar_arte(
                    orden, admin, "Resolución insuficiente (72 DPI) y textos fuera del margen de sangrado de 5 mm."
                )

        # Alertas de ejemplo
        tinta = Insumo.objects.get(nombre="Tinta Cyan Sublimación")
        hilo = Insumo.objects.get(nombre="Hilo Bordado Negro")
        insumos_services.reportar_alerta(
            usuario=usuarios["operario.sublimacion@kotoduo.test"], insumo=tinta,
            area=Area.objects.get(nombre="SUBLIMACION"), nivel="CRITICO",
            nota="Bidón principal bajo el 15%.",
        )
        insumos_services.reportar_alerta(
            usuario=usuarios["operario.bordado@kotoduo.test"], insumo=hilo,
            area=Area.objects.get(nombre="BORDADO"), nivel="BAJO", nota="Quedan 2 conos activos.",
        )

    def handle(self, *args, **options):
        if options["reset"]:
            self._reset()
        self._sembrar()
        self.stdout.write(self.style.SUCCESS(
            f"Seed OK · {Usuario.objects.count()} usuarios, {PlantillaProducto.objects.count()} plantillas, "
            f"{OrdenTrabajo.objects.count()} órdenes, {AlertaInsumo.objects.count()} alertas."
        ))
        self.stdout.write("Credenciales demo (contraseña común): " + PASSWORD_DEMO)
        for email, _, rol, area in USUARIOS:
            self.stdout.write(f"  {rol:<9} {email}" + (f"  [{area}]" if area else ""))
