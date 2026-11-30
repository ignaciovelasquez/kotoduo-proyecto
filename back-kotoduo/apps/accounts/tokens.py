from django.conf import settings
from rest_framework_simplejwt.tokens import RefreshToken


def crear_refresh(usuario) -> RefreshToken:
    """Refresh token con claims de rol/área (el access token los hereda)."""
    refresh = RefreshToken.for_user(usuario)
    refresh["rol"] = usuario.rol.nombre
    refresh["area"] = usuario.area.nombre if usuario.area_id else None
    return refresh


def poner_cookie_refresh(response, refresh: RefreshToken) -> None:
    response.set_cookie(
        settings.AUTH_COOKIE_NAME,
        str(refresh),
        max_age=settings.AUTH_COOKIE_MAX_AGE,
        httponly=True,
        secure=settings.AUTH_COOKIE_SECURE,
        samesite=settings.AUTH_COOKIE_SAMESITE,
        path=settings.AUTH_COOKIE_PATH,
    )


def borrar_cookie_refresh(response) -> None:
    response.delete_cookie(
        settings.AUTH_COOKIE_NAME,
        path=settings.AUTH_COOKIE_PATH,
        samesite=settings.AUTH_COOKIE_SAMESITE,
    )
