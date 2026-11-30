"""Permisos RBAC por rol (ADMIN / VENDEDOR / OPERARIO)."""
from rest_framework.permissions import BasePermission

ADMIN = "ADMIN"
VENDEDOR = "VENDEDOR"
OPERARIO = "OPERARIO"


def nombre_rol(user) -> str | None:
    rol = getattr(user, "rol", None)
    return getattr(rol, "nombre", None)


def es_operario(user) -> bool:
    return bool(user and user.is_authenticated and nombre_rol(user) == OPERARIO)


class _RolPermission(BasePermission):
    roles: tuple[str, ...] = ()

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and nombre_rol(user) in self.roles)


class IsAdmin(_RolPermission):
    roles = (ADMIN,)


class IsAdminOrVendedor(_RolPermission):
    roles = (ADMIN, VENDEDOR)


class IsAdminOrOperario(_RolPermission):
    roles = (ADMIN, OPERARIO)
