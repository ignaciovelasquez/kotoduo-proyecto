"""Pruebas de Concurrencia, Idempotencia y Estrés sobre endpoints críticos."""
import time

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile

from apps.accounts.models import Area, Rol, Usuario
from apps.core.catalogos import crear_catalogos
from apps.insumos.models import AlertaInsumo, Insumo
from apps.ordenes import services
from apps.ordenes.models import PlantillaProducto
from tests.conftest import PDF_BYTES, cliente_autenticado


@pytest.mark.django_db(transaction=True)
def test_idempotencia_doble_compra_y_doble_avance_con_bloqueo():
    """Verifica que compras o avances duplicados sobre el mismo estado devuelven 409 sin corromper datos."""
    crear_catalogos()
    admin = Usuario.objects.create_user(
        email="conc_admin@test.kotoduo",
        password="Clave-Segura-2026",
        nombre="Admin Conc",
        rol=Rol.objects.get(nombre="ADMIN"),
    )
    tinta = Insumo.objects.get(nombre="Tinta Cyan Sublimación")
    stock_inicial = tinta.stock_actual
    alerta = AlertaInsumo.objects.create(
        insumo=tinta,
        area=Area.objects.get(nombre="SUBLIMACION"),
        nivel="CRITICO",
        reportada_por=admin,
    )

    c = cliente_autenticado(admin)
    r1 = c.post(f"/api/alertas-insumo/{alerta.id}/comprar/", {"cantidad": "5.00"}, format="json")
    r2 = c.post(f"/api/alertas-insumo/{alerta.id}/comprar/", {"cantidad": "5.00"}, format="json")
    assert r1.status_code == 200
    assert r2.status_code == 409

    tinta.refresh_from_db()
    assert tinta.stock_actual == stock_inicial + 5

    # Doble aprobación sobre la misma orden: primera 200, segunda 409
    pl = PlantillaProducto.objects.get(codigo="ESTAMPADO")
    creada = c.post(
        "/api/ordenes/",
        {
            "cliente": "Doble Aprobación",
            "cantidad": 10,
            "plantilla": str(pl.id),
            "arte": SimpleUploadedFile("arte.pdf", PDF_BYTES, content_type="application/pdf"),
        },
        format="multipart",
    )
    assert creada.status_code == 201
    oid = creada.data["id"]
    assert c.post(f"/api/ordenes/{oid}/aprobar/").status_code == 200
    assert c.post(f"/api/ordenes/{oid}/aprobar/").status_code == 409


@pytest.mark.django_db(transaction=True)
def test_estres_rafaga_60_consultas_sin_errores_5xx():
    """Ráfaga de 60 requests consecutivos sobre los endpoints principales: 0 errores 5xx y latencia baja."""
    crear_catalogos()
    admin = Usuario.objects.create_user(
        email="stress_admin@test.kotoduo",
        password="Clave-Segura-2026",
        nombre="Admin Stress",
        rol=Rol.objects.get(nombre="ADMIN"),
    )
    vendedor = Usuario.objects.create_user(
        email="stress_vend@test.kotoduo",
        password="Clave-Segura-2026",
        nombre="Vend Stress",
        rol=Rol.objects.get(nombre="VENDEDOR"),
    )
    pl = PlantillaProducto.objects.get(codigo="CONFECCION")
    meta = {
        "sanity_asset_id": "local-s",
        "url_cdn": "/media/artes/s.pdf",
        "almacenamiento": "LOCAL",
        "nombre_archivo": "s.pdf",
        "mime_type": "application/pdf",
        "tamano_bytes": 120,
    }
    for i in range(20):
        ot = services.crear_orden(
            creador=vendedor, cliente=f"Stress {i}", cantidad=10 + i, plantilla=pl, arte_meta=dict(meta)
        )
        if i % 2 == 0:
            services.aprobar_arte(ot, admin)

    c = cliente_autenticado(admin)
    endpoints = [
        "/api/ordenes/",
        "/api/dashboard/kpis/",
        "/api/insumos/",
        "/api/alertas-insumo/",
        "/api/auditoria/",
    ]
    tiempos = []
    for i in range(60):
        ep = endpoints[i % len(endpoints)]
        t0 = time.perf_counter()
        resp = c.get(ep)
        tiempos.append(time.perf_counter() - t0)
        assert resp.status_code == 200, f"{ep} devolvió {resp.status_code}"

    tiempos.sort()
    p95 = tiempos[int(len(tiempos) * 0.95) - 1]
    assert max(tiempos) < 1.5, f"Latencia máxima demasiado alta: {max(tiempos):.3f}s"
    assert p95 < 0.5, f"p95 demasiado alto: {p95:.3f}s"
