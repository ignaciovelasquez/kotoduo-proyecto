"""Casos de prueba CP-01 a CP-12 de Kotoduo + pruebas de seguridad complementarias."""
import io
import json
import time
from decimal import Decimal

import pytest
import requests
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.db import connection
from django.db.models import ProtectedError
from rest_framework.test import APIClient

from apps.accounts.models import Rol, Usuario
from apps.auditoria.models import LogAuditoria, RegistroInmutableError
from apps.insumos.models import ConsumoInsumo, Insumo
from apps.ordenes import services
from apps.ordenes.models import DisenoArte, EstadoEtapa, OrdenTrabajo, PlantillaProducto
from tests.conftest import PASSWORD, PDF_BYTES, pdf_valido

LOGIN = "/api/auth/login/"


# --------------------------------------------------------------------------- #
# CP-01 · Rate limiting de login
# --------------------------------------------------------------------------- #
def test_cp01_cinco_fallos_401_y_sexto_intento_429(vendedor):
    client = APIClient()
    payload = {"email": vendedor.email, "password": "contrasena-incorrecta"}
    codigos = [client.post(LOGIN, payload, format="json").status_code for _ in range(5)]
    assert codigos == [401] * 5

    sexto = client.post(LOGIN, payload, format="json")
    assert sexto.status_code == 429
    assert sexto["Retry-After"] == "60"
    # incluso con la clave correcta sigue bloqueado durante la ventana
    assert client.post(LOGIN, {"email": vendedor.email, "password": PASSWORD}, format="json").status_code == 429
    assert LogAuditoria.objects.filter(accion="LOGIN_BLOQUEADO_429").exists()


# --------------------------------------------------------------------------- #
# CP-02 · Creación de orden (Vendedor, Confección, 25 uds, PDF)
# --------------------------------------------------------------------------- #
def test_cp02_vendedor_crea_ot001_pendiente_diseno_con_etapas(api_vendedor, crear_orden_http):
    resp = crear_orden_http(api_vendedor, plantilla="CONFECCION", cantidad=25)
    assert resp.status_code == 201, resp.content
    assert resp.data["codigo_ot"] == "OT-001"
    assert resp.data["estado_general"] == "PENDIENTE_DISENO"
    assert resp.data["arte"]["estado_aprobacion"] == "PENDIENTE"
    assert [e["area"] for e in resp.data["etapas"]] == ["CORTE", "SUBLIMACION", "BORDADO", "CONFECCION", "EMPAQUE"]
    assert [e["secuencia"] for e in resp.data["etapas"]] == [1, 2, 3, 4, 5]
    assert {e["estado_etapa"] for e in resp.data["etapas"]} == {"PENDIENTE"}  # bloqueada hasta aprobar arte
    assert DisenoArte.objects.get(orden__codigo_ot="OT-001").estado_aprobacion == "PENDIENTE"


# --------------------------------------------------------------------------- #
# CP-03 · Finalizar etapa en OT aprobada
# --------------------------------------------------------------------------- #
def test_cp03_operario_corte_finaliza_etapa_y_siguiente_queda_en_proceso(
    api_admin, api_vendedor, api_op_corte, crear_orden_http
):
    oid = crear_orden_http(api_vendedor).data["id"]
    assert api_admin.post(f"/api/ordenes/{oid}/aprobar/").status_code == 200

    # El operario ve la OT aprobada en su cola
    cola = api_op_corte.get("/api/ordenes/")
    assert [o["codigo_ot"] for o in cola.data] == ["OT-001"]

    resp = api_op_corte.patch(f"/api/ordenes/{oid}/avanzar/")
    assert resp.status_code == 200, resp.content
    estados = {e["area"]: e["estado_etapa"] for e in resp.data["etapas"]}
    assert estados["CORTE"] == "COMPLETADA"
    assert estados["SUBLIMACION"] == "EN_PROCESO"
    assert estados["BORDADO"] == "PENDIENTE"
    assert resp.data["etapa_actual"] == "SUBLIMACION"
    # ya no está en la cola de Corte
    assert api_op_corte.get("/api/ordenes/").data == []


# --------------------------------------------------------------------------- #
# CP-04 · Quality Gate (409) + auditoría
# --------------------------------------------------------------------------- #
def test_cp04_avance_sin_arte_aprobado_409_y_log(api_vendedor, api_op_corte, crear_orden_http):
    oid = crear_orden_http(api_vendedor).data["id"]  # arte PENDIENTE
    resp = api_op_corte.patch(f"/api/ordenes/{oid}/avanzar/")
    assert resp.status_code == 409
    log = LogAuditoria.objects.get(accion="AVANCE_BLOQUEADO_409")
    assert log.orden.codigo_ot == "OT-001"
    assert log.usuario.email == "corte@test.kotoduo"
    assert not OrdenTrabajo.objects.get(pk=oid).etapas.filter(estado_etapa="COMPLETADA").exists()


# --------------------------------------------------------------------------- #
# CP-05 · Cantidad sugerida de reposición (4 órdenes × 0,5 L = 2,0)
# --------------------------------------------------------------------------- #
def test_cp05_alerta_con_cantidad_sugerida_2_0(api_vendedor, api_op_sublimacion, crear_orden_http):
    from apps.accounts.models import Area
    tinta = Insumo.objects.create(nombre="Tinta Cyan CP-05", unidad="L", stock_actual=Decimal("0"))
    ConsumoInsumo.objects.create(
        insumo=tinta, plantilla=PlantillaProducto.objects.get(codigo="CONFECCION"),
        area=Area.objects.get(nombre="SUBLIMACION"), cantidad_por_unidad=Decimal("0.5"),
    )
    for _ in range(4):  # 4 órdenes activas de 1 unidad => 0,5 L cada una
        assert crear_orden_http(api_vendedor, cantidad=1).status_code == 201

    resp = api_op_sublimacion.post(
        "/api/alertas-insumo/", {"insumo": str(tinta.id), "nivel": "CRITICO", "nota": "Quedan 100 mL"}, format="json"
    )
    assert resp.status_code == 201, resp.content
    assert resp.data["cantidad_sugerida"] == 2.0
    assert resp.data["area"] == "SUBLIMACION"
    assert len(resp.data["desglose"]) == 4


# --------------------------------------------------------------------------- #
# CP-06 · Cantidad inválida
# --------------------------------------------------------------------------- #
@pytest.mark.parametrize("cantidad", [0, -5])
def test_cp06_cantidad_cero_o_negativa_400(api_vendedor, crear_orden_http, cantidad):
    resp = crear_orden_http(api_vendedor, cantidad=cantidad)
    assert resp.status_code == 400
    assert "cantidad" in resp.data
    assert OrdenTrabajo.objects.count() == 0


# --------------------------------------------------------------------------- #
# CP-07 · Auditoría inmutable
# --------------------------------------------------------------------------- #
def test_cp07_delete_y_patch_en_auditoria_405(api_admin, admin):
    for metodo in ("delete", "patch", "put", "post"):
        resp = getattr(api_admin, metodo)("/api/auditoria/")
        assert resp.status_code == 405, f"{metodo.upper()} devolvió {resp.status_code}"
    assert api_admin.get("/api/auditoria/").status_code == 200

    # defensa en profundidad: el ORM también rechaza modificaciones
    log = LogAuditoria.objects.first()
    log.detalle = "alterado"
    with pytest.raises(RegistroInmutableError):
        log.save()
    with pytest.raises(RegistroInmutableError):
        log.delete()
    with pytest.raises(RegistroInmutableError):
        LogAuditoria.objects.all().update(detalle="x")
    with pytest.raises(RegistroInmutableError):
        LogAuditoria.objects.all().delete()


# --------------------------------------------------------------------------- #
# CP-08 · BOLA: operario fuera de su área
# --------------------------------------------------------------------------- #
def test_cp08_operario_bordado_no_puede_avanzar_orden_en_sublimacion(
    api_admin, api_vendedor, api_op_corte, api_op_bordado, crear_orden_http
):
    oid = crear_orden_http(api_vendedor).data["id"]
    api_admin.post(f"/api/ordenes/{oid}/aprobar/")
    assert api_op_corte.patch(f"/api/ordenes/{oid}/avanzar/").status_code == 200  # ahora activa en SUBLIMACION

    resp = api_op_bordado.patch(f"/api/ordenes/{oid}/avanzar/")
    assert resp.status_code == 403
    assert LogAuditoria.objects.filter(accion="ACCESO_DENEGADO_403", orden_id=oid).exists()
    sub = OrdenTrabajo.objects.get(pk=oid).etapas.get(area__nombre="SUBLIMACION")
    assert sub.estado_etapa == EstadoEtapa.EN_PROCESO  # sin cambios


# --------------------------------------------------------------------------- #
# CP-09 · Inyección SQL neutralizada por el ORM
# --------------------------------------------------------------------------- #
def test_cp09_sqli_en_filtro_codigo_devuelve_lista_vacia(api_admin, api_vendedor, crear_orden_http):
    crear_orden_http(api_vendedor)
    payload = "' OR '1'='1'; DROP TABLE orden_trabajo;--"
    resp = api_admin.get("/api/ordenes/", {"codigo": payload})
    assert resp.status_code == 200
    assert resp.data == []
    # la tabla sigue intacta
    assert OrdenTrabajo.objects.count() == 1
    assert api_admin.get("/api/ordenes/", {"codigo": "OT-001"}).data[0]["codigo_ot"] == "OT-001"


# --------------------------------------------------------------------------- #
# CP-10 · Firma mágica: .exe renombrado a .pdf
# --------------------------------------------------------------------------- #
def test_cp10_exe_renombrado_a_pdf_415(api_vendedor, crear_orden_http):
    falso = SimpleUploadedFile("factura.pdf", b"MZ\x90\x00\x03\x00\x00\x00" + b"\x00" * 200,
                               content_type="application/pdf")
    resp = crear_orden_http(api_vendedor, archivo=falso)
    assert resp.status_code == 415
    assert OrdenTrabajo.objects.count() == 0
    assert LogAuditoria.objects.filter(accion="ARCHIVO_RECHAZADO").exists()


def test_cp10b_extension_exe_y_otras_incoherencias_415(api_vendedor, crear_orden_http):
    casos = [
        SimpleUploadedFile("virus.exe", b"MZ\x90\x00", content_type="application/octet-stream"),
        SimpleUploadedFile("foto.png", PDF_BYTES, content_type="image/png"),  # PDF disfrazado de PNG
        SimpleUploadedFile("logo.svg", b"<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>",
                           content_type="image/svg+xml"),
    ]
    for archivo in casos:
        assert crear_orden_http(api_vendedor, archivo=archivo).status_code == 415, archivo.name


def test_cp10c_archivos_validos_aceptados_y_limite_de_tamano(api_vendedor, crear_orden_http, settings):
    png = SimpleUploadedFile("a.png", b"\x89PNG\r\n\x1a\n" + b"\x00" * 50, content_type="image/png")
    jpg = SimpleUploadedFile("a.jpg", b"\xff\xd8\xff\xe0" + b"\x00" * 50, content_type="image/jpeg")
    svg = SimpleUploadedFile("a.svg", b"<?xml version='1.0'?><svg xmlns='http://www.w3.org/2000/svg'/>",
                             content_type="image/svg+xml")
    ai = SimpleUploadedFile("a.ai", PDF_BYTES, content_type="application/illustrator")
    for archivo in (png, jpg, svg, ai):
        assert crear_orden_http(api_vendedor, archivo=archivo).status_code == 201, archivo.name

    settings.ARTE_MAX_BYTES = 100  # simula límite de 25 MB sin crear un archivo gigante
    grande = SimpleUploadedFile("grande.pdf", PDF_BYTES + b"0" * 200, content_type="application/pdf")
    assert crear_orden_http(api_vendedor, archivo=grande).status_code == 413


# --------------------------------------------------------------------------- #
# CP-11 · Rendimiento con 50 órdenes
# --------------------------------------------------------------------------- #
def test_cp11_listado_con_50_ordenes_en_menos_de_2_segundos(api_admin, api_op_corte, admin, vendedor):
    plantilla = PlantillaProducto.objects.get(codigo="CONFECCION")
    meta = {"sanity_asset_id": "local-x", "url_cdn": "/media/artes/x.pdf", "almacenamiento": "LOCAL",
            "nombre_archivo": "x.pdf", "mime_type": "application/pdf", "tamano_bytes": 10}
    for i in range(50):
        orden = services.crear_orden(creador=vendedor, cliente=f"Cliente {i}", cantidad=10 + i,
                                     plantilla=plantilla, arte_meta=dict(meta))
        if i % 2 == 0:
            services.aprobar_arte(orden, admin)
    assert OrdenTrabajo.objects.count() == 50

    t0 = time.perf_counter()
    resp = api_admin.get("/api/ordenes/")
    dt_tablero = time.perf_counter() - t0
    assert resp.status_code == 200 and len(resp.data) == 50
    assert dt_tablero < 2.0, f"Tablero tardó {dt_tablero:.2f}s"

    t0 = time.perf_counter()
    cola = api_op_corte.get("/api/ordenes/")
    dt_cola = time.perf_counter() - t0
    assert cola.status_code == 200 and len(cola.data) == 25
    assert dt_cola < 2.0, f"Cola tardó {dt_cola:.2f}s"

    t0 = time.perf_counter()
    assert api_admin.get("/api/dashboard/kpis/").status_code == 200
    assert time.perf_counter() - t0 < 2.0


# --------------------------------------------------------------------------- #
# CP-12 · Exportación / respaldo e integridad relacional
# --------------------------------------------------------------------------- #
def test_cp12_exportacion_csv_respaldo_e_integridad(api_admin, api_vendedor, crear_orden_http):
    crear_orden_http(api_vendedor)
    crear_orden_http(api_vendedor, plantilla="LETREROS", cantidad=3)

    # 1) Exportación CSV de auditoría
    resp = api_admin.get("/api/auditoria/exportar/")
    assert resp.status_code == 200
    assert resp["Content-Type"].startswith("text/csv")
    assert "attachment" in resp["Content-Disposition"]
    texto = resp.content.decode("utf-8-sig")
    assert texto.splitlines()[0] == "timestamp_utc,usuario,rol,accion,orden,detalle,ip_origen"
    assert "ORDEN_CREADA" in texto and "OT-001" in texto and "OT-002" in texto

    # 2) Respaldo (dumpdata) coherente con la BD
    buffer = io.StringIO()
    call_command("dumpdata", "accounts", "ordenes", "insumos", "auditoria", stdout=buffer)
    volcado = json.loads(buffer.getvalue())
    por_modelo: dict[str, int] = {}
    for fila in volcado:
        por_modelo[fila["model"]] = por_modelo.get(fila["model"], 0) + 1
    assert por_modelo["ordenes.ordentrabajo"] == OrdenTrabajo.objects.count() == 2
    assert por_modelo["ordenes.disenoarte"] == 2
    assert por_modelo["ordenes.etapaorden"] == 5 + 3
    assert por_modelo["auditoria.logauditoria"] == LogAuditoria.objects.count()

    # 3) Integridad referencial: ON DELETE RESTRICT y sin huérfanos
    connection.check_constraints()
    with pytest.raises(ProtectedError):
        Rol.objects.get(nombre="VENDEDOR").delete()
    with pytest.raises(ProtectedError):
        OrdenTrabajo.objects.get(codigo_ot="OT-001").delete()
    with pytest.raises(ProtectedError):
        PlantillaProducto.objects.get(codigo="CONFECCION").delete()
    assert not OrdenTrabajo.objects.filter(arte__isnull=True).exists()


# =========================================================================== #
# Pruebas complementarias de seguridad y reglas de negocio
# =========================================================================== #
def test_login_emite_cookie_refresh_httponly_secure_samesite_strict_y_rota(vendedor):
    client = APIClient()
    resp = client.post(LOGIN, {"email": vendedor.email, "password": PASSWORD}, format="json")
    assert resp.status_code == 200
    assert resp.data["expires_in"] == 3600
    assert "refresh" not in resp.data  # el refresh NUNCA va en el cuerpo
    cookie = resp.cookies["kotoduo_refresh"]
    assert cookie["httponly"] is True or cookie["httponly"] == True  # noqa: E712
    assert cookie["secure"] is True or cookie["secure"] == True  # noqa: E712
    assert cookie["samesite"] == "Strict"
    assert cookie["path"] == "/api/auth/"

    viejo = cookie.value
    refrescado = client.post("/api/auth/refresh/")
    assert refrescado.status_code == 200 and refrescado.data["access"]
    assert refrescado.cookies["kotoduo_refresh"].value != viejo  # rotación

    # el refresh anterior quedó en lista negra
    reutilizado = APIClient()
    reutilizado.cookies["kotoduo_refresh"] = viejo
    assert reutilizado.post("/api/auth/refresh/").status_code == 401

    assert client.post("/api/auth/logout/").status_code == 204
    assert client.post("/api/auth/refresh/").status_code == 401


def test_password_se_guarda_con_argon2id(vendedor):
    assert vendedor.password.startswith("argon2$argon2id$")


def test_rbac_solo_admin_aprueba_y_rechazo_exige_10_caracteres(
    api_admin, api_vendedor, api_op_corte, crear_orden_http
):
    oid = crear_orden_http(api_vendedor).data["id"]
    assert api_vendedor.post(f"/api/ordenes/{oid}/aprobar/").status_code == 403
    assert api_op_corte.post(f"/api/ordenes/{oid}/aprobar/").status_code == 403

    corto = api_admin.post(f"/api/ordenes/{oid}/rechazar/", {"observacion_rechazo": "corto"}, format="json")
    assert corto.status_code == 400
    ok = api_admin.post(f"/api/ordenes/{oid}/rechazar/",
                        {"observacion_rechazo": "Resolución insuficiente (72 DPI)"}, format="json")
    assert ok.status_code == 200
    assert ok.data["estado_general"] == "DISENO_RECHAZADO"
    assert ok.data["arte"]["estado_aprobacion"] == "RECHAZADO"

    # la orden rechazada sigue bloqueada para el taller y se puede reemplazar el arte
    assert api_op_corte.patch(f"/api/ordenes/{oid}/avanzar/").status_code == 409
    nuevo = api_vendedor.post(f"/api/ordenes/{oid}/arte/", {"arte": pdf_valido("v2.pdf")}, format="multipart")
    assert nuevo.status_code == 200
    assert nuevo.data["arte"]["estado_aprobacion"] == "PENDIENTE"
    assert nuevo.data["estado_general"] == "PENDIENTE_DISENO"


def test_bola_operario_no_puede_ver_ordenes_de_areas_ajenas(api_vendedor, api_op_bordado, crear_orden_http):
    oid = crear_orden_http(api_vendedor, plantilla="ESTAMPADO").data["id"]  # CORTE → SUBLIMACION → EMPAQUE
    assert api_op_bordado.get(f"/api/ordenes/{oid}/").status_code == 403
    assert api_op_bordado.patch(f"/api/ordenes/{oid}/avanzar/").status_code == 403


def test_endpoints_requieren_autenticacion_y_vendedor_no_avanza(api_vendedor, crear_orden_http):
    assert APIClient().get("/api/ordenes/").status_code == 401
    assert APIClient().get("/api/auditoria/").status_code == 401
    oid = crear_orden_http(api_vendedor).data["id"]
    assert api_vendedor.patch(f"/api/ordenes/{oid}/avanzar/").status_code == 403
    assert api_vendedor.get("/api/auditoria/").status_code == 403


def test_orden_completa_hasta_finalizada(api_admin, api_vendedor, admin, crear_orden_http):
    oid = crear_orden_http(api_vendedor, plantilla="ESTAMPADO").data["id"]
    api_admin.post(f"/api/ordenes/{oid}/aprobar/")
    for _ in range(3):  # el admin puede operar cualquier etapa
        resp = api_admin.patch(f"/api/ordenes/{oid}/avanzar/")
        assert resp.status_code == 200
    assert resp.data["estado_general"] == "FINALIZADA"
    assert resp.data["semaforo"] == "COMPLETADA"
    assert api_admin.patch(f"/api/ordenes/{oid}/avanzar/").status_code == 409


def test_alerta_comprada_suma_stock_y_solo_admin(api_admin, api_op_sublimacion, op_sublimacion):
    tinta = Insumo.objects.get(nombre="Tinta Cyan Sublimación")
    alerta = api_op_sublimacion.post("/api/alertas-insumo/", {"insumo": str(tinta.id), "nivel": "BAJO"},
                                     format="json").data
    assert api_op_sublimacion.post(f"/api/alertas-insumo/{alerta['id']}/comprar/").status_code == 403
    resp = api_admin.post(f"/api/alertas-insumo/{alerta['id']}/comprar/", {"cantidad": "10"}, format="json")
    assert resp.status_code == 200 and resp.data["estado"] == "COMPRADA"
    tinta.refresh_from_db()
    assert tinta.stock_actual == Decimal("13.00")
    assert api_admin.post(f"/api/alertas-insumo/{alerta['id']}/comprar/").status_code == 409


def test_csv_neutraliza_inyeccion_de_formulas(api_admin, admin):
    from apps.auditoria.services import registrar
    registrar(admin, "PRUEBA", detalle="=HYPERLINK(\"http://malo\")")
    texto = api_admin.get("/api/auditoria/exportar/").content.decode("utf-8-sig")
    assert "'=HYPERLINK" in texto and ",=HYPERLINK" not in texto


def test_subida_a_sanity_cuando_hay_credenciales(settings, api_vendedor, crear_orden_http, monkeypatch):
    settings.SANITY_PROJECT_ID, settings.SANITY_DATASET, settings.SANITY_API_TOKEN = "abc123", "production", "tok"
    capturado = {}

    class RespuestaFalsa:
        def raise_for_status(self):
            return None

        def json(self):
            return {"document": {"_id": "file-xyz-pdf", "url": "https://cdn.sanity.io/files/abc123/production/xyz.pdf"}}

    def post_falso(url, **kwargs):
        capturado["url"], capturado["kwargs"] = url, kwargs
        return RespuestaFalsa()

    monkeypatch.setattr("apps.ordenes.storage.requests.post", post_falso)
    resp = crear_orden_http(api_vendedor)
    assert resp.status_code == 201
    assert resp.data["arte"]["almacenamiento"] == "SANITY"
    assert resp.data["arte"]["url"].startswith("https://cdn.sanity.io/files/")
    assert resp.data["arte"]["sanity_asset_id"] == "file-xyz-pdf"
    assert "abc123.api.sanity.io" in capturado["url"] and "/assets/files/production" in capturado["url"]
    assert capturado["kwargs"]["headers"]["Authorization"] == "Bearer tok"


def test_fallo_de_sanity_con_credenciales_devuelve_502(settings, api_vendedor, crear_orden_http, monkeypatch):
    settings.SANITY_PROJECT_ID, settings.SANITY_DATASET, settings.SANITY_API_TOKEN = "abc123", "production", "tok"

    def caido(url, **kwargs):
        raise requests.ConnectionError("sin red")

    monkeypatch.setattr("apps.ordenes.storage.requests.post", caido)
    assert crear_orden_http(api_vendedor).status_code == 502
    assert OrdenTrabajo.objects.count() == 0


def test_fallback_local_cuando_no_hay_credenciales_sanity(api_vendedor, crear_orden_http):
    resp = crear_orden_http(api_vendedor)
    assert resp.data["arte"]["almacenamiento"] == "LOCAL"
    assert resp.data["arte"]["url"].startswith("/media/artes/")
    assert resp.data["arte"]["sanity_asset_id"].startswith("local-")


def test_seed_cumple_la_especificacion(db):
    call_command("seed", verbosity=0)
    assert Usuario.objects.filter(rol__nombre="ADMIN").count() == 1
    assert Usuario.objects.filter(rol__nombre="VENDEDOR").count() == 1
    assert Usuario.objects.filter(rol__nombre="OPERARIO").count() == 3
    assert PlantillaProducto.objects.count() == 4
    assert OrdenTrabajo.objects.count() == 10
    estados = set(DisenoArte.objects.values_list("estado_aprobacion", flat=True))
    assert estados == {"PENDIENTE", "APROBADO", "RECHAZADO"}
    call_command("seed", verbosity=0)  # idempotente
    assert OrdenTrabajo.objects.count() == 10


def test_documentacion_openapi_disponible(db):
    client = APIClient()
    resp = client.get("/api/schema/")
    assert resp.status_code == 200
    assert b"/api/ordenes/" in resp.content
    assert client.get("/api/docs/").status_code == 200
