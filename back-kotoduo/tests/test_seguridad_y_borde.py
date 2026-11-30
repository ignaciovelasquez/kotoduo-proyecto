"""Pruebas de Seguridad (Auth, RBAC, IDOR/BOLA, XSS/SVG, SQLi) y Casos Borde."""
from decimal import Decimal

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.test import APIClient

from apps.accounts.models import Area, Usuario
from apps.insumos.models import Insumo
from apps.ordenes.archivos import nombre_seguro
from apps.ordenes.models import OrdenTrabajo, PlantillaProducto
from tests.conftest import PASSWORD, PDF_BYTES, cliente_autenticado, pdf_valido


def test_jwt_invalido_o_usuario_inactivo_rechazado(vendedor):
    # Token manipulado -> 401
    c = APIClient()
    c.credentials(HTTP_AUTHORIZATION="Bearer token.manipulado.invalido")
    assert c.get("/api/ordenes/").status_code == 401

    # Usuario desactivado -> 401 en login y 401 en refresh
    c_auth = cliente_autenticado(vendedor)
    vendedor.is_active = False
    vendedor.save(update_fields=["is_active"])
    assert c_auth.post("/api/auth/refresh/").status_code == 401
    assert APIClient().post(
        "/api/auth/login/", {"email": vendedor.email, "password": PASSWORD}, format="json"
    ).status_code == 401


def test_matriz_rbac_y_bola_completa(
    api_admin, api_vendedor, api_op_corte, api_op_sublimacion, crear_orden_http, op_corte
):
    oid = crear_orden_http(api_vendedor, plantilla="CONFECCION").data["id"]
    tinta = Insumo.objects.get(nombre="Tinta Cyan Sublimación")

    # Operario no puede acceder a KPIs, auditoría, crear orden, aprobar, rechazar, reemplazar arte
    for client in (api_op_corte, api_op_sublimacion):
        assert client.get("/api/dashboard/kpis/").status_code == 403
        assert client.get("/api/auditoria/").status_code == 403
        assert client.get("/api/auditoria/exportar/").status_code == 403
        assert crear_orden_http(client).status_code == 403
        assert client.post(f"/api/ordenes/{oid}/aprobar/").status_code == 403
        assert client.post(
            f"/api/ordenes/{oid}/rechazar/", {"observacion_rechazo": "1234567890"}, format="json"
        ).status_code == 403
        assert client.post(
            f"/api/ordenes/{oid}/arte/", {"arte": pdf_valido("x.pdf")}, format="multipart"
        ).status_code == 403

    # Vendedor no puede aprobar, rechazar, avanzar etapa ni consultar auditoría
    assert api_vendedor.post(f"/api/ordenes/{oid}/aprobar/").status_code == 403
    assert api_vendedor.post(
        f"/api/ordenes/{oid}/rechazar/", {"observacion_rechazo": "1234567890"}, format="json"
    ).status_code == 403
    assert api_vendedor.patch(f"/api/ordenes/{oid}/avanzar/").status_code == 403
    assert api_vendedor.get("/api/auditoria/").status_code == 403
    assert api_vendedor.get("/api/auditoria/exportar/").status_code == 403

    # BOLA en AlertasInsumo: operario de Sublimación no ve alertas reportadas en CORTE
    alerta_corte = api_op_corte.post(
        "/api/alertas-insumo/", {"insumo": str(tinta.id), "nivel": "BAJO"}, format="json"
    )
    assert alerta_corte.status_code == 201
    assert alerta_corte.data["area"] == "CORTE"
    # Intento de suplantar área en payload es ignorado por el backend (fuerza user.area)
    alerta_suplantada = api_op_corte.post(
        "/api/alertas-insumo/",
        {"insumo": str(tinta.id), "nivel": "CRITICO", "area": "BORDADO"},
        format="json",
    )
    assert alerta_suplantada.status_code == 201
    assert alerta_suplantada.data["area"] == "CORTE"
    assert api_op_sublimacion.get("/api/alertas-insumo/").data == []


def test_sqli_en_todos_los_filtros_y_busquedas(api_admin, api_vendedor, crear_orden_http):
    crear_orden_http(api_vendedor)
    payloads = [
        "' OR '1'='1'; DROP TABLE orden_trabajo;--",
        "1' UNION SELECT null, email, password FROM usuario--",
        "%'; DELETE FROM log_auditoria;--",
    ]
    for p in payloads:
        assert api_admin.get("/api/ordenes/", {"codigo": p}).data == []
        assert api_admin.get("/api/ordenes/", {"cliente": p}).data == []
        assert api_admin.get("/api/auditoria/", {"accion": p}).data == []
        assert api_admin.get("/api/auditoria/", {"orden": p}).data == []
        assert api_admin.get("/api/auditoria/", {"usuario": p}).data == []
    assert OrdenTrabajo.objects.count() == 1


def test_xss_svg_vectores_avanzados_y_sanitizacion_nombre(api_vendedor, crear_orden_http):
    vectores_svg = [
        b"<svg xmlns='http://www.w3.org/2000/svg'><animate onbegin='alert(1)'/></svg>",
        b"<svg xmlns='http://www.w3.org/2000/svg'><set attributeName='onmouseover' to='alert(1)'/></svg>",
        b"<svg xmlns='http://www.w3.org/2000/svg'><use href='data:text/html,<script>alert(1)</script>'/></svg>",
        b"<svg xmlns='http://www.w3.org/2000/svg' onload='fetch(`https://evil.test`)'></svg>",
    ]
    for i, contenido in enumerate(vectores_svg):
        f = SimpleUploadedFile(f"xss_{i}.svg", contenido, content_type="image/svg+xml")
        assert crear_orden_http(api_vendedor, archivo=f).status_code == 415

    # Path traversal en nombre de archivo es neutralizado
    limpio = nombre_seguro("../../etc/passwd;rm -rf /..pdf")
    assert "/" not in limpio and "\\" not in limpio and ".." not in limpio[:2]
    assert len(limpio) <= 100


def test_payloads_vacios_tipos_erroneos_y_limites_extremos(
    api_admin, api_vendedor, crear_orden_http, catalogos
):
    # Payloads vacíos -> 400
    assert APIClient().post("/api/auth/login/", {}, format="json").status_code == 400
    assert api_vendedor.post("/api/ordenes/", {}, format="multipart").status_code == 400
    assert api_vendedor.post("/api/alertas-insumo/", {}, format="json").status_code == 400

    # Tipos erróneos y valores borde en creación de orden
    pl = PlantillaProducto.objects.get(codigo="CONFECCION")
    for cantidad_invalida in ["abc", "1.5", "", 0, -1, -999999]:
        r = api_vendedor.post(
            "/api/ordenes/",
            {
                "cliente": "Test",
                "cantidad": cantidad_invalida,
                "plantilla": str(pl.id),
                "arte": pdf_valido(),
            },
            format="multipart",
        )
        assert r.status_code == 400, f"cantidad={cantidad_invalida} devolvió {r.status_code}"

    # Cliente solo espacios o > 150 caracteres -> 400
    assert crear_orden_http(api_vendedor, cliente="   ").status_code == 400
    assert crear_orden_http(api_vendedor, cliente="X" * 151).status_code == 400

    # Fecha inválida -> 400
    r_fecha = api_vendedor.post(
        "/api/ordenes/",
        {
            "cliente": "Cliente Fecha",
            "cantidad": 1,
            "plantilla": str(pl.id),
            "fecha_entrega": "31-99-2026",
            "arte": pdf_valido(),
        },
        format="multipart",
    )
    assert r_fecha.status_code == 400

    # UUID inexistente / malformado -> 404
    assert api_admin.get("/api/ordenes/no-es-uuid/").status_code == 404
    assert api_admin.get("/api/ordenes/00000000-0000-0000-0000-000000000000/").status_code == 404

    # Borde observación de rechazo: 9 chars -> 400, 10 chars -> 200
    oid = crear_orden_http(api_vendedor, cantidad=1).data["id"]
    assert api_admin.post(
        f"/api/ordenes/{oid}/rechazar/", {"observacion_rechazo": "123456789"}, format="json"
    ).status_code == 400
    assert api_admin.post(
        f"/api/ordenes/{oid}/rechazar/", {"observacion_rechazo": "1234567890"}, format="json"
    ).status_code == 200

    # Archivo vacío (0 bytes): DRF FileField rechaza antes de la firma mágica con 400 Bad Request
    vacio = SimpleUploadedFile("vacio.pdf", b"", content_type="application/pdf")
    assert crear_orden_http(api_vendedor, archivo=vacio).status_code in (400, 415)


def test_presupuesto_consultas_sin_n_plus_1(
    api_admin, api_vendedor, crear_orden_http, django_assert_num_queries
):
    """Verifica que listar 15 órdenes no dispare consultas N+1 por cada etapa o arte."""
    for i in range(15):
        assert crear_orden_http(api_vendedor, cliente=f"Cliente {i}").status_code == 201

    # Con select_related + prefetch_related, el número de queries es O(1) (~4-6 queries), nunca > 10
    with django_assert_num_queries(6, exact=False):
        resp = api_admin.get("/api/ordenes/")
    assert resp.status_code == 200 and len(resp.data) == 15

    # /api/insumos/ con cache en InsumoSerializer y prefetch_related
    resp_ins = api_admin.get("/api/insumos/")
    assert resp_ins.status_code == 200 and len(resp_ins.data) == 4
