"""Configuración Django de Kotoduo.

Principio 12-factor: todo lo sensible o específico del entorno llega por variables
de entorno (o por un archivo ``.env`` local que NO se versiona).
"""
import os
from datetime import timedelta
from pathlib import Path

import dj_database_url
from django.core.exceptions import ImproperlyConfigured
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


def env_bool(name: str, default: bool = False) -> bool:
    valor = os.environ.get(name)
    if valor is None or valor.strip() == "":
        return default
    return valor.strip().lower() in {"1", "true", "yes", "on", "si", "sí"}


def env_list(name: str, default: str = "") -> list[str]:
    return [i.strip() for i in os.environ.get(name, default).split(",") if i.strip()]


# --------------------------------------------------------------------------- #
# Núcleo
# --------------------------------------------------------------------------- #
DEBUG = env_bool("DJANGO_DEBUG", False)

SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY", "")
if not SECRET_KEY:
    if DEBUG:
        SECRET_KEY = "dev-inseguro-solo-para-localhost-no-usar-en-produccion-0123456789"
    else:
        raise ImproperlyConfigured(
            "Define DJANGO_SECRET_KEY (obligatoria cuando DJANGO_DEBUG=False)."
        )

ALLOWED_HOSTS = env_list("DJANGO_ALLOWED_HOSTS", "localhost,127.0.0.1")
_railway_host = os.environ.get("RAILWAY_PUBLIC_DOMAIN", "").strip()
if _railway_host:
    ALLOWED_HOSTS.append(_railway_host)

CSRF_TRUSTED_ORIGINS = env_list("CSRF_TRUSTED_ORIGINS")

INSTALLED_APPS = [
    "django.contrib.contenttypes",
    "django.contrib.auth",
    "django.contrib.staticfiles",
    "corsheaders",
    "rest_framework",
    "rest_framework_simplejwt.token_blacklist",
    "drf_spectacular",
    "apps.core",
    "apps.accounts",
    "apps.ordenes",
    "apps.insumos",
    "apps.auditoria",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"
WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {"context_processors": ["django.template.context_processors.request"]},
    }
]

# --------------------------------------------------------------------------- #
# Base de datos: PostgreSQL 16 en Railway (DATABASE_URL). SQLite solo como
# conveniencia local cuando no hay DATABASE_URL.
# --------------------------------------------------------------------------- #
_db_url = os.environ.get("DATABASE_URL") or f"sqlite:///{BASE_DIR / 'db.sqlite3'}"
DATABASES = {
    "default": dj_database_url.parse(_db_url, conn_max_age=600, conn_health_checks=True)
}
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# --------------------------------------------------------------------------- #
# Autenticación y contraseñas (Argon2id primero)
# --------------------------------------------------------------------------- #
AUTH_USER_MODEL = "accounts.Usuario"

PASSWORD_HASHERS = [
    "django.contrib.auth.hashers.Argon2PasswordHasher",
    "django.contrib.auth.hashers.PBKDF2PasswordHasher",
]
AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator",
     "OPTIONS": {"min_length": 8}},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
]

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=60),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=1),
    "ROTATE_REFRESH_TOKENS": True,
    "BLACKLIST_AFTER_ROTATION": True,
    "UPDATE_LAST_LOGIN": False,
    "AUTH_HEADER_TYPES": ("Bearer",),
    "ALGORITHM": "HS256",
}

# Cookie del refresh token: HttpOnly + Secure + SameSite=Strict
AUTH_COOKIE_NAME = os.environ.get("AUTH_COOKIE_NAME", "kotoduo_refresh")
AUTH_COOKIE_SECURE = env_bool("AUTH_COOKIE_SECURE", True)
AUTH_COOKIE_SAMESITE = "Strict"
AUTH_COOKIE_PATH = "/api/auth/"
AUTH_COOKIE_MAX_AGE = int(SIMPLE_JWT["REFRESH_TOKEN_LIFETIME"].total_seconds())

# Rate limiting de login (HTTP 429)
LOGIN_MAX_FALLOS = int(os.environ.get("LOGIN_MAX_FALLOS", "5"))
LOGIN_MAX_FALLOS_POR_IP = int(os.environ.get("LOGIN_MAX_FALLOS_POR_IP", "20"))
LOGIN_VENTANA_SEGUNDOS = int(os.environ.get("LOGIN_VENTANA_SEGUNDOS", "60"))

# Si el backend corre detrás de un proxy de confianza (Next rewrites, Railway),
# la IP real llega en X-Forwarded-For.
TRUST_X_FORWARDED_FOR = env_bool("TRUST_X_FORWARDED_FOR", False)

# --------------------------------------------------------------------------- #
# DRF / OpenAPI
# --------------------------------------------------------------------------- #
REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ],
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.IsAuthenticated"],
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
    "DEFAULT_PARSER_CLASSES": [
        "rest_framework.parsers.JSONParser",
        "rest_framework.parsers.MultiPartParser",
        "rest_framework.parsers.FormParser",
    ],
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
    "COERCE_DECIMAL_TO_STRING": False,
    "DEFAULT_PAGINATION_CLASS": None,
}

DOCS_PUBLIC = env_bool("DOCS_PUBLIC", True)

SPECTACULAR_SETTINGS = {
    "TITLE": "Kotoduo API",
    "DESCRIPTION": (
        "API del sistema web PWA de gestión operativa del taller textil y gráfico "
        "Kotoduo. Incluye Quality Gate (409), RBAC/BOLA (403), carga segura de artes "
        "(415), auditoría inmutable (405) y rate limiting de login (429)."
    ),
    "VERSION": "1.0.0",
    "SERVE_INCLUDE_SCHEMA": False,
    "COMPONENT_SPLIT_REQUEST": True,
    "SCHEMA_PATH_PREFIX": r"/api",
}

# --------------------------------------------------------------------------- #
# CORS (con el proxy de Next.js casi no se usa, pero queda listo para Vercel)
# --------------------------------------------------------------------------- #
CORS_ALLOWED_ORIGINS = env_list("CORS_ALLOWED_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000")
CORS_ALLOW_CREDENTIALS = True

# --------------------------------------------------------------------------- #
# Seguridad HTTP
# --------------------------------------------------------------------------- #
SECURE_CONTENT_TYPE_NOSNIFF = True
X_FRAME_OPTIONS = "DENY"
SECURE_REFERRER_POLICY = "same-origin"
SECURE_SSL_REDIRECT = env_bool("DJANGO_SECURE_SSL_REDIRECT", not DEBUG)
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SECURE_HSTS_SECONDS = 0 if DEBUG else int(os.environ.get("SECURE_HSTS_SECONDS", "31536000"))
SECURE_HSTS_INCLUDE_SUBDOMAINS = not DEBUG
CSRF_COOKIE_SECURE = not DEBUG

# --------------------------------------------------------------------------- #
# Archivos: estáticos (WhiteNoise) y media local (fallback si no hay Sanity)
# --------------------------------------------------------------------------- #
STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {"BACKEND": "whitenoise.storage.CompressedStaticFilesStorage"},
}
MEDIA_URL = "/media/"
MEDIA_ROOT = Path(os.environ.get("MEDIA_ROOT") or BASE_DIR / "media")
SERVE_LOCAL_MEDIA = env_bool("SERVE_LOCAL_MEDIA", DEBUG)

ARTE_MAX_BYTES = 25 * 1024 * 1024  # 25 MB
# Evita que Django cargue cuerpos gigantes en memoria antes de llegar a la vista.
DATA_UPLOAD_MAX_MEMORY_SIZE = 30 * 1024 * 1024

# --------------------------------------------------------------------------- #
# Sanity.io (Content Lake). Si faltan credenciales se usa almacenamiento local.
# --------------------------------------------------------------------------- #
SANITY_PROJECT_ID = os.environ.get("SANITY_PROJECT_ID", "").strip()
SANITY_DATASET = os.environ.get("SANITY_DATASET", "").strip()
SANITY_API_TOKEN = os.environ.get("SANITY_API_TOKEN", "").strip()
SANITY_API_VERSION = os.environ.get("SANITY_API_VERSION", "2024-01-01").strip()

# --------------------------------------------------------------------------- #
# Internacionalización
# --------------------------------------------------------------------------- #
LANGUAGE_CODE = "es-cl"
TIME_ZONE = "UTC"
USE_I18N = True
USE_TZ = True

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "handlers": {"console": {"class": "logging.StreamHandler"}},
    "root": {"handlers": ["console"], "level": os.environ.get("LOG_LEVEL", "INFO")},
}
