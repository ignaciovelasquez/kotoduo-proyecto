from django.contrib.auth.hashers import Argon2PasswordHasher


class FastArgon2PasswordHasher(Argon2PasswordHasher):
    """Argon2id con costo mínimo. SOLO para la suite de pruebas (velocidad)."""

    time_cost = 1
    memory_cost = 1024
    parallelism = 1
