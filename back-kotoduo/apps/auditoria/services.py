from apps.auditoria.models import LogAuditoria


def registrar(usuario, accion: str, orden=None, detalle: str = "", ip: str | None = None) -> LogAuditoria:
    """Escribe una entrada inmutable de auditoría.

    ``usuario`` puede ser None/AnonymousUser (p. ej. login fallido).
    """
    if usuario is not None and not getattr(usuario, "pk", None):
        usuario = None
    return LogAuditoria.objects.create(
        usuario=usuario, orden=orden, accion=accion, detalle=detalle[:2000], ip_origen=ip,
    )
