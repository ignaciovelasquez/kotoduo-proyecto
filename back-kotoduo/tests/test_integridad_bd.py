"""Pruebas de Integridad de Base de Datos (UNIQUE, NOT NULL, CHECK, FK PROTECT, transacciones)."""
from decimal import Decimal

import pytest
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError, transaction
from django.db.models import ProtectedError

from apps.accounts.models import Area, Rol, Usuario
from apps.auditoria.models import LogAuditoria
from apps.insumos.models import AlertaInsumo, ConsumoInsumo, Insumo
from apps.ordenes import services
from apps.ordenes.models import (
    DisenoArte,
    EtapaOrden,
    OrdenTrabajo,
    PlantillaEtapa,
    PlantillaProducto,
)


def test_unique_constraints_modelos(catalogos, vendedor):
    # 1. Usuario.email único
    with pytest.raises(IntegrityError):
        with transaction.atomic():
            Usuario.objects.create(
                email=vendedor.email,
                nombre="Duplicado",
                rol=Rol.objects.get(nombre="VENDEDOR"),
            )

    # 2. Rol.nombre y Area.nombre únicos
    with pytest.raises(IntegrityError):
        with transaction.atomic():
            Rol.objects.create(nombre="ADMIN")
    with pytest.raises(IntegrityError):
        with transaction.atomic():
            Area.objects.create(nombre="CORTE")

    # 3. PlantillaProducto.codigo único
    with pytest.raises(IntegrityError):
        with transaction.atomic():
            PlantillaProducto.objects.create(codigo="CONFECCION", nombre="Otro nombre")

    # 4. PlantillaEtapa (plantilla, secuencia) único
    pl = PlantillaProducto.objects.get(codigo="CONFECCION")
    with pytest.raises(IntegrityError):
        with transaction.atomic():
            PlantillaEtapa.objects.create(
                plantilla=pl,
                area=Area.objects.get(nombre="CORTE"),
                secuencia=1,
                tiempo_estandar_min=30,
            )

    # 5. ConsumoInsumo (insumo, plantilla, area) único
    tinta = Insumo.objects.get(nombre="Tinta Cyan Sublimación")
    with pytest.raises(IntegrityError):
        with transaction.atomic():
            ConsumoInsumo.objects.create(
                insumo=tinta,
                plantilla=pl,
                area=Area.objects.get(nombre="SUBLIMACION"),
                cantidad_por_unidad=Decimal("1.0"),
            )


def test_unique_codigo_ot_etapa_orden_y_diseno_arte_1a1(vendedor):
    pl = PlantillaProducto.objects.get(codigo="ESTAMPADO")
    meta = {
        "sanity_asset_id": "local-1",
        "url_cdn": "/media/artes/1.pdf",
        "almacenamiento": "LOCAL",
        "nombre_archivo": "1.pdf",
        "mime_type": "application/pdf",
        "tamano_bytes": 100,
    }
    ot = services.crear_orden(
        creador=vendedor, cliente="Cliente A", cantidad=10, plantilla=pl, arte_meta=meta
    )

    # OrdenTrabajo.codigo_ot único
    with pytest.raises(IntegrityError):
        with transaction.atomic():
            OrdenTrabajo.objects.create(
                codigo_ot=ot.codigo_ot, cliente="Cliente B", cantidad=5, plantilla=pl, creador=vendedor
            )

    # DisenoArte relación 1:1 con OrdenTrabajo
    with pytest.raises(IntegrityError):
        with transaction.atomic():
            DisenoArte.objects.create(orden=ot, subido_por=vendedor, **meta)

    # EtapaOrden (orden, secuencia) único
    with pytest.raises(IntegrityError):
        with transaction.atomic():
            EtapaOrden.objects.create(
                orden=ot,
                area=Area.objects.get(nombre="CORTE"),
                secuencia=1,
                tiempo_estandar_min=30,
            )


def test_check_y_not_null_constraints_en_bd(catalogos, vendedor):
    pl = PlantillaProducto.objects.get(codigo="ESTAMPADO")

    # CHECK cantidad > 0 en OrdenTrabajo
    with pytest.raises(IntegrityError):
        with transaction.atomic():
            OrdenTrabajo.objects.create(
                codigo_ot="OT-CHK0", cliente="Zero", cantidad=0, plantilla=pl, creador=vendedor
            )

    # NOT NULL en OrdenTrabajo.creador
    with pytest.raises(IntegrityError):
        with transaction.atomic():
            OrdenTrabajo.objects.create(
                codigo_ot="OT-NULL", cliente="Sin Creador", cantidad=5, plantilla=pl, creador=None
            )

    # CHECK tiempo_estandar_min > 0 en PlantillaEtapa
    with pytest.raises(IntegrityError):
        with transaction.atomic():
            PlantillaEtapa.objects.create(
                plantilla=pl,
                area=Area.objects.get(nombre="EMPAQUE"),
                secuencia=99,
                tiempo_estandar_min=0,
            )

    # CHECK stock_actual >= 0 en Insumo
    with pytest.raises(IntegrityError):
        with transaction.atomic():
            Insumo.objects.create(nombre="Negativo", unidad="u", stock_actual=Decimal("-0.01"))

    # CHECK cantidad_por_unidad > 0 en ConsumoInsumo
    tinta = Insumo.objects.get(nombre="Tinta Cyan Sublimación")
    with pytest.raises(IntegrityError):
        with transaction.atomic():
            ConsumoInsumo.objects.create(
                insumo=tinta,
                plantilla=pl,
                area=Area.objects.get(nombre="LETREROS"),
                cantidad_por_unidad=Decimal("0"),
            )


def test_operario_sin_area_falla_validacion_modelo(catalogos):
    rol_op = Rol.objects.get(nombre="OPERARIO")
    u = Usuario(email="sinarea@test.kotoduo", nombre="Sin Area", rol=rol_op, area=None)
    u.set_password("Clave-Segura-2026")
    with pytest.raises(DjangoValidationError) as exc:
        u.full_clean(exclude=["password"])
    assert "area" in exc.value.message_dict


def test_atomicidad_transaccional_crear_orden_rollback(vendedor, monkeypatch):
    """Si falla la creación de etapas dentro de crear_orden, no debe quedar ninguna OT huérfana."""
    pl = PlantillaProducto.objects.get(codigo="CONFECCION")
    meta = {
        "sanity_asset_id": "local-rb",
        "url_cdn": "/media/artes/rb.pdf",
        "almacenamiento": "LOCAL",
        "nombre_archivo": "rb.pdf",
        "mime_type": "application/pdf",
        "tamano_bytes": 50,
    }

    def boom(*args, **kwargs):
        raise RuntimeError("Falla simulada en bulk_create")

    monkeypatch.setattr(EtapaOrden.objects, "bulk_create", boom)
    with pytest.raises(RuntimeError):
        services.crear_orden(
            creador=vendedor, cliente="Rollback Test", cantidad=10, plantilla=pl, arte_meta=meta
        )

    assert OrdenTrabajo.objects.count() == 0
    assert DisenoArte.objects.count() == 0
    assert EtapaOrden.objects.count() == 0
    assert not LogAuditoria.objects.filter(accion="ORDEN_CREADA").exists()


def test_on_delete_protect_en_todas_las_relaciones(admin, vendedor, op_corte, crear_orden_http, api_vendedor):
    crear_orden_http(api_vendedor)
    tinta = Insumo.objects.get(nombre="Tinta Cyan Sublimación")
    AlertaInsumo.objects.create(
        insumo=tinta,
        area=Area.objects.get(nombre="CORTE"),
        nivel="BAJO",
        reportada_por=op_corte,
    )

    with pytest.raises(ProtectedError):
        vendedor.delete()
    with pytest.raises(ProtectedError):
        Area.objects.get(nombre="CORTE").delete()
    with pytest.raises(ProtectedError):
        tinta.delete()
