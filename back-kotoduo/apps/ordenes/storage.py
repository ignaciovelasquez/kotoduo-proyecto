"""Almacenamiento de artes: Sanity.io Content Lake con fallback local automático.

- Si SANITY_PROJECT_ID, SANITY_DATASET y SANITY_API_TOKEN están definidos -> Sanity.
- Si faltan credenciales -> disco local (MEDIA_ROOT/artes) servido en /media/.
- Si hay credenciales pero Sanity falla -> 502 (no se degrada en silencio).
"""
import logging
import uuid
from pathlib import Path

import requests
from django.conf import settings

from apps.core.exceptions import BadGateway

logger = logging.getLogger(__name__)


def sanity_configurado() -> bool:
    return bool(settings.SANITY_PROJECT_ID and settings.SANITY_DATASET and settings.SANITY_API_TOKEN)


def _subir_a_sanity(contenido: bytes, nombre: str, mime: str) -> dict:
    url = (
        f"https://{settings.SANITY_PROJECT_ID}.api.sanity.io/"
        f"v{settings.SANITY_API_VERSION}/assets/files/{settings.SANITY_DATASET}"
    )
    try:
        resp = requests.post(
            url,
            params={"filename": nombre},
            data=contenido,
            headers={"Authorization": f"Bearer {settings.SANITY_API_TOKEN}", "Content-Type": mime},
            timeout=30,
        )
        resp.raise_for_status()
        doc = resp.json()["document"]
        return {"sanity_asset_id": doc["_id"], "url_cdn": doc["url"], "almacenamiento": "SANITY"}
    except (requests.RequestException, KeyError, ValueError) as exc:
        logger.error("Falló la subida a Sanity: %s", exc)
        raise BadGateway("No se pudo almacenar el arte en Sanity.io.") from exc


def _guardar_local(contenido: bytes, nombre: str) -> dict:
    uid = uuid.uuid4().hex
    carpeta = Path(settings.MEDIA_ROOT) / "artes"
    carpeta.mkdir(parents=True, exist_ok=True)
    archivo = f"{uid}_{nombre}"
    (carpeta / archivo).write_bytes(contenido)
    return {
        "sanity_asset_id": f"local-{uid}",
        "url_cdn": f"{settings.MEDIA_URL}artes/{archivo}",
        "almacenamiento": "LOCAL",
    }


def subir_arte(contenido: bytes, nombre: str, mime: str) -> dict:
    if sanity_configurado():
        return _subir_a_sanity(contenido, nombre, mime)
    return _guardar_local(contenido, nombre)
