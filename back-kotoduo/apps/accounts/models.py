import uuid

from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.core.exceptions import ValidationError
from django.db import models
from django.utils import timezone


class RolNombre(models.TextChoices):
    ADMIN = "ADMIN", "Administrador"
    VENDEDOR = "VENDEDOR", "Vendedor"
    OPERARIO = "OPERARIO", "Operario de taller"


class AreaNombre(models.TextChoices):
    CORTE = "CORTE", "Corte"
    SUBLIMACION = "SUBLIMACION", "Sublimación"
    BORDADO = "BORDADO", "Bordado"
    CONFECCION = "CONFECCION", "Confección"
    LETREROS = "LETREROS", "Letreros"
    EMPAQUE = "EMPAQUE", "Empaque"


class Rol(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    nombre = models.CharField(max_length=20, unique=True, choices=RolNombre.choices)

    class Meta:
        db_table = "rol"
        ordering = ["nombre"]

    def __str__(self) -> str:
        return self.nombre


class Area(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    nombre = models.CharField(max_length=20, unique=True, choices=AreaNombre.choices)

    class Meta:
        db_table = "area"
        ordering = ["nombre"]

    def __str__(self) -> str:
        return self.nombre


class UsuarioManager(BaseUserManager):
    use_in_migrations = True

    def create_user(self, email, password=None, **extra):
        if not email:
            raise ValueError("El email es obligatorio.")
        usuario = self.model(email=self.normalize_email(email).lower(), **extra)
        usuario.set_password(password)  # hash Argon2id
        usuario.full_clean(exclude=["password"])
        usuario.save(using=self._db)
        return usuario

    def create_superuser(self, email, password=None, **extra):
        rol, _ = Rol.objects.get_or_create(nombre=RolNombre.ADMIN)
        extra.setdefault("rol", rol)
        extra.setdefault("is_superuser", True)
        return self.create_user(email, password, **extra)


class Usuario(AbstractBaseUser, PermissionsMixin):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    email = models.EmailField(unique=True, max_length=254)
    nombre = models.CharField(max_length=120)
    rol = models.ForeignKey(Rol, on_delete=models.PROTECT, related_name="usuarios", db_column="id_rol")
    area = models.ForeignKey(
        Area, on_delete=models.PROTECT, related_name="usuarios", db_column="id_area",
        null=True, blank=True,
    )
    is_active = models.BooleanField(default=True)
    date_joined = models.DateTimeField(default=timezone.now)

    objects = UsuarioManager()

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["nombre"]

    class Meta:
        db_table = "usuario"
        ordering = ["email"]

    def clean(self):
        super().clean()
        if self.rol_id and self.rol.nombre == RolNombre.OPERARIO and not self.area_id:
            raise ValidationError({"area": "Un operario debe tener un área asignada."})

    def __str__(self) -> str:
        return self.email
