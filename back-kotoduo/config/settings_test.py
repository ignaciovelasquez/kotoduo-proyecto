"""Configuración usada por pytest: aislada de cualquier .env local."""
import os
import tempfile

os.environ.setdefault("DJANGO_SECRET_KEY", "clave-solo-para-pytest-0123456789-abcdefghijklmnopqrstuvwxyz")
os.environ["DJANGO_DEBUG"] = "False"
# SQLite en memoria por defecto; para probar contra PostgreSQL define TEST_DATABASE_URL.
os.environ["DATABASE_URL"] = os.environ.get("TEST_DATABASE_URL", "sqlite://:memory:")
# Forzar almacenamiento local: nunca llamar a Sanity real desde los tests.
os.environ["SANITY_PROJECT_ID"] = ""
os.environ["SANITY_DATASET"] = ""
os.environ["SANITY_API_TOKEN"] = ""
os.environ["DJANGO_SECURE_SSL_REDIRECT"] = "False"

from .settings import *  # noqa: E402,F401,F403

ALLOWED_HOSTS = ["testserver", "localhost", "127.0.0.1"]
PASSWORD_HASHERS = ["config.hashers.FastArgon2PasswordHasher"]  # Argon2id con costo mínimo
MEDIA_ROOT = tempfile.mkdtemp(prefix="kotoduo-test-media-")
AUTH_COOKIE_SECURE = True
TRUST_X_FORWARDED_FOR = False
