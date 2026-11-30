import ipaddress

from django.conf import settings


def get_client_ip(request) -> str | None:
    """IP de origen (para auditoría y rate limiting).

    Solo se confía en ``X-Forwarded-For`` si ``TRUST_X_FORWARDED_FOR`` está activo
    (backend detrás de un proxy propio: Next.js rewrites / Railway).
    """
    valor = None
    if getattr(settings, "TRUST_X_FORWARDED_FOR", False):
        xff = request.META.get("HTTP_X_FORWARDED_FOR")
        if xff:
            valor = xff.split(",")[0].strip()
    if not valor:
        valor = request.META.get("REMOTE_ADDR")
    try:
        return str(ipaddress.ip_address(valor)) if valor else None
    except ValueError:
        return None
