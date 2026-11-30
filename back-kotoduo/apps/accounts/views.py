from django.conf import settings
from django.contrib.auth import authenticate
from django.core.cache import cache
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.settings import api_settings
from rest_framework_simplejwt.tokens import RefreshToken

from apps.accounts.models import Usuario
from apps.accounts.serializers import LoginSerializer, UsuarioSerializer
from apps.accounts.tokens import borrar_cookie_refresh, crear_refresh, poner_cookie_refresh
from apps.auditoria.services import registrar
from apps.core.utils import get_client_ip


def _incrementar(clave: str, ventana: int) -> int:
    cache.add(clave, 0, timeout=ventana)
    try:
        return cache.incr(clave)
    except ValueError:  # expiró entre add e incr
        cache.set(clave, 1, timeout=ventana)
        return 1


class LoginView(APIView):
    """POST /api/auth/login/ — JWT de acceso (60 min) + refresh en cookie HttpOnly."""

    permission_classes = [AllowAny]
    authentication_classes: list = []

    @extend_schema(request=LoginSerializer, responses={200: dict, 401: dict, 429: dict},
                   summary="Iniciar sesión (rate limit: 5 fallos/min => 429)")
    def post(self, request):
        ser = LoginSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        email = ser.validated_data["email"].strip().lower()
        password = ser.validated_data["password"]

        ip = get_client_ip(request) or "desconocida"
        ventana = settings.LOGIN_VENTANA_SEGUNDOS
        clave_par = f"login:fallos:{ip}:{email}"
        clave_ip = f"login:fallos:ip:{ip}"

        if (cache.get(clave_par, 0) >= settings.LOGIN_MAX_FALLOS
                or cache.get(clave_ip, 0) >= settings.LOGIN_MAX_FALLOS_POR_IP):
            registrar(None, "LOGIN_BLOQUEADO_429", detalle=f"email={email}", ip=ip)
            resp = Response(
                {"detail": "Demasiados intentos fallidos. Espera 1 minuto e inténtalo de nuevo."},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )
            resp["Retry-After"] = str(ventana)
            return resp

        usuario = authenticate(request=request, email=email, password=password)
        if usuario is None or not usuario.is_active:
            _incrementar(clave_par, ventana)
            _incrementar(clave_ip, ventana)
            registrar(None, "LOGIN_FALLIDO", detalle=f"email={email}", ip=ip)
            return Response({"detail": "Credenciales inválidas."}, status=status.HTTP_401_UNAUTHORIZED)

        cache.delete(clave_par)
        usuario = Usuario.objects.select_related("rol", "area").get(pk=usuario.pk)
        refresh = crear_refresh(usuario)
        registrar(usuario, "LOGIN_EXITOSO", ip=ip)

        resp = Response(
            {
                "access": str(refresh.access_token),
                "expires_in": int(api_settings.ACCESS_TOKEN_LIFETIME.total_seconds()),
                "usuario": UsuarioSerializer(usuario).data,
            }
        )
        poner_cookie_refresh(resp, refresh)
        return resp


class RefreshView(APIView):
    """POST /api/auth/refresh/ — rota el refresh token (cookie) y emite un nuevo access."""

    permission_classes = [AllowAny]
    authentication_classes: list = []

    @extend_schema(request=None, responses={200: dict, 401: dict}, summary="Renovar access token")
    def post(self, request):
        crudo = request.COOKIES.get(settings.AUTH_COOKIE_NAME)
        if not crudo:
            return Response({"detail": "Sin sesión."}, status=status.HTTP_401_UNAUTHORIZED)
        try:
            viejo = RefreshToken(crudo)
            usuario = Usuario.objects.select_related("rol", "area").filter(
                pk=viejo[api_settings.USER_ID_CLAIM], is_active=True
            ).first()
            if usuario is None:
                raise TokenError("Usuario inexistente o inactivo")
            viejo.blacklist()
        except TokenError:
            resp = Response({"detail": "Sesión expirada."}, status=status.HTTP_401_UNAUTHORIZED)
            borrar_cookie_refresh(resp)
            return resp

        nuevo = crear_refresh(usuario)
        resp = Response(
            {
                "access": str(nuevo.access_token),
                "expires_in": int(api_settings.ACCESS_TOKEN_LIFETIME.total_seconds()),
                "usuario": UsuarioSerializer(usuario).data,
            }
        )
        poner_cookie_refresh(resp, nuevo)
        return resp


class LogoutView(APIView):
    """POST /api/auth/logout/ — invalida el refresh token y borra la cookie."""

    permission_classes = [AllowAny]
    authentication_classes: list = []

    @extend_schema(request=None, responses={204: None}, summary="Cerrar sesión")
    def post(self, request):
        crudo = request.COOKIES.get(settings.AUTH_COOKIE_NAME)
        if crudo:
            try:
                token = RefreshToken(crudo)
                usuario = Usuario.objects.filter(pk=token[api_settings.USER_ID_CLAIM]).first()
                token.blacklist()
                registrar(usuario, "LOGOUT", ip=get_client_ip(request))
            except TokenError:
                pass
        resp = Response(status=status.HTTP_204_NO_CONTENT)
        borrar_cookie_refresh(resp)
        return resp


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(responses=UsuarioSerializer, summary="Usuario autenticado")
    def get(self, request):
        usuario = Usuario.objects.select_related("rol", "area").get(pk=request.user.pk)
        return Response(UsuarioSerializer(usuario).data)
