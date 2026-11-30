"""Excepciones HTTP de dominio que DRF no trae de fábrica."""
from rest_framework import status
from rest_framework.exceptions import APIException


class Conflict(APIException):
    """HTTP 409: el estado actual del recurso impide la operación (p. ej. Quality Gate)."""

    status_code = status.HTTP_409_CONFLICT
    default_detail = "La operación entra en conflicto con el estado actual del recurso."
    default_code = "conflict"


class PayloadTooLarge(APIException):
    """HTTP 413: archivo mayor al máximo permitido."""

    status_code = status.HTTP_413_REQUEST_ENTITY_TOO_LARGE
    default_detail = "El archivo supera el tamaño máximo permitido."
    default_code = "payload_too_large"


class UnsupportedFile(APIException):
    """HTTP 415: tipo de archivo no permitido o firma mágica inconsistente."""

    status_code = status.HTTP_415_UNSUPPORTED_MEDIA_TYPE
    default_detail = "Tipo de archivo no permitido."
    default_code = "unsupported_media_type"


class BadGateway(APIException):
    """HTTP 502: falla de un servicio externo (p. ej. Sanity.io)."""

    status_code = status.HTTP_502_BAD_GATEWAY
    default_detail = "Falló el servicio externo de almacenamiento."
    default_code = "bad_gateway"
