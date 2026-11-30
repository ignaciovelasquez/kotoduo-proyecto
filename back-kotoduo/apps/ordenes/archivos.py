"""Validación segura de artes: extensión + firma mágica real + tamaño.

Nunca se confía en la extensión ni en el Content-Type declarado por el cliente.
"""
import os
import re
from dataclasses import dataclass

from django.conf import settings

from apps.core.exceptions import PayloadTooLarge, UnsupportedFile

# extensión -> tipos reales (detectados por firma) aceptables
PERMITIDOS: dict[str, set[str]] = {
    ".pdf": {"application/pdf"},
    ".ai": {"application/pdf", "application/postscript"},  # .ai moderno = PDF; legado = PostScript
    ".png": {"image/png"},
    ".jpg": {"image/jpeg"},
    ".jpeg": {"image/jpeg"},
    ".svg": {"image/svg+xml"},
}

_SVG_PELIGROSO = re.compile(
    rb"<\s*script|\bon[a-z]+\s*=|javascript\s*:|data\s*:\s*text/html|<\s*iframe|<\s*embed|<\s*object|<\s*foreignObject|<\s*animate|<\s*set\b|<\s*use\b",
    re.IGNORECASE,
)


@dataclass
class ArchivoValidado:
    nombre: str
    extension: str
    mime: str
    tamano: int
    contenido: bytes


def detectar_mime(cabecera: bytes) -> str | None:
    """Detecta el tipo real a partir de la firma (magic bytes)."""
    if cabecera.startswith(b"%PDF-"):
        return "application/pdf"
    if cabecera.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if cabecera.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if cabecera.startswith(b"%!PS-Adobe"):
        return "application/postscript"
    texto = cabecera.lstrip(b"\xef\xbb\xbf \t\r\n").lower()
    if (texto.startswith(b"<?xml") or texto.startswith(b"<svg") or texto.startswith(b"<!doctype svg")
            or texto.startswith(b"<!--")) and b"<svg" in cabecera.lower():
        return "image/svg+xml"
    return None


def nombre_seguro(nombre: str) -> str:
    base = os.path.basename(nombre or "arte")
    base = re.sub(r"[^A-Za-z0-9._-]", "_", base).lstrip(".")
    return base[:100] or "arte"


def validar_archivo(archivo) -> ArchivoValidado:
    """Valida un UploadedFile. Lanza 413 (tamaño) o 415 (tipo/firma)."""
    maximo = settings.ARTE_MAX_BYTES
    if archivo.size > maximo:
        raise PayloadTooLarge(f"El archivo supera el máximo de {maximo // (1024 * 1024)} MB.")
    if archivo.size == 0:
        raise UnsupportedFile("El archivo está vacío.")

    nombre = nombre_seguro(archivo.name)
    ext = os.path.splitext(nombre)[1].lower()
    if ext not in PERMITIDOS:
        raise UnsupportedFile("Extensión no permitida. Usa .pdf, .ai, .png, .jpg o .svg.")

    archivo.seek(0)
    contenido = archivo.read(maximo + 1)
    if len(contenido) > maximo:
        raise PayloadTooLarge(f"El archivo supera el máximo de {maximo // (1024 * 1024)} MB.")

    mime = detectar_mime(contenido[:2048])
    if mime is None or mime not in PERMITIDOS[ext]:
        raise UnsupportedFile(
            "El contenido real del archivo no coincide con su extensión (firma mágica inválida)."
        )
    if mime == "image/svg+xml" and _SVG_PELIGROSO.search(contenido):
        raise UnsupportedFile("El SVG contiene scripts o contenido activo no permitido.")

    return ArchivoValidado(nombre=nombre, extension=ext, mime=mime, tamano=len(contenido), contenido=contenido)
