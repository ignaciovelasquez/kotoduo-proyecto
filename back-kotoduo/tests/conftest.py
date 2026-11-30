import pytest
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.test import APIClient

from apps.accounts.models import Area, Rol, Usuario
from apps.core.catalogos import crear_catalogos
from apps.ordenes.models import PlantillaProducto

PASSWORD = "Clave-Segura-2026"
PDF_BYTES = b"%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n"


@pytest.fixture(autouse=True)
def limpiar_cache():
    cache.clear()
    yield
    cache.clear()


@pytest.fixture
def catalogos(db):
    crear_catalogos()


def _crear_usuario(email, nombre, rol, area=None):
    return Usuario.objects.create_user(
        email=email, password=PASSWORD, nombre=nombre,
        rol=Rol.objects.get(nombre=rol), area=Area.objects.get(nombre=area) if area else None,
    )


@pytest.fixture
def admin(catalogos):
    return _crear_usuario("admin@test.kotoduo", "Admin Test", "ADMIN")


@pytest.fixture
def vendedor(catalogos):
    return _crear_usuario("vendedor@test.kotoduo", "Vendedor Test", "VENDEDOR")


@pytest.fixture
def op_corte(catalogos):
    return _crear_usuario("corte@test.kotoduo", "Operario Corte", "OPERARIO", "CORTE")


@pytest.fixture
def op_sublimacion(catalogos):
    return _crear_usuario("sublimacion@test.kotoduo", "Operario Sublimación", "OPERARIO", "SUBLIMACION")


@pytest.fixture
def op_bordado(catalogos):
    return _crear_usuario("bordado@test.kotoduo", "Operario Bordado", "OPERARIO", "BORDADO")


def cliente_autenticado(usuario) -> APIClient:
    """Login real (POST /api/auth/login/) y cabecera Bearer con el JWT emitido."""
    client = APIClient()
    resp = client.post("/api/auth/login/", {"email": usuario.email, "password": PASSWORD}, format="json")
    assert resp.status_code == 200, resp.content
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {resp.data['access']}")
    return client


@pytest.fixture
def api_admin(admin):
    return cliente_autenticado(admin)


@pytest.fixture
def api_vendedor(vendedor):
    return cliente_autenticado(vendedor)


@pytest.fixture
def api_op_corte(op_corte):
    return cliente_autenticado(op_corte)


@pytest.fixture
def api_op_sublimacion(op_sublimacion):
    return cliente_autenticado(op_sublimacion)


@pytest.fixture
def api_op_bordado(op_bordado):
    return cliente_autenticado(op_bordado)


def pdf_valido(nombre="arte.pdf"):
    return SimpleUploadedFile(nombre, PDF_BYTES, content_type="application/pdf")


@pytest.fixture
def crear_orden_http():
    def _crear(client, plantilla="CONFECCION", cantidad=25, archivo=None, cliente="Cliente de Prueba"):
        pl = PlantillaProducto.objects.get(codigo=plantilla)
        return client.post(
            "/api/ordenes/",
            {"cliente": cliente, "cantidad": cantidad, "plantilla": str(pl.id), "arte": archivo or pdf_valido()},
            format="multipart",
        )
    return _crear
