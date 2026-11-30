import uuid

from django.conf import settings
from django.db import models
from django.utils import timezone


class RegistroInmutableError(Exception):
    """Se intentó modificar o borrar un registro de auditoría."""


class LogQuerySet(models.QuerySet):
    """Bloquea modificaciones/borrados masivos desde el ORM."""

    def update(self, **kwargs):
        raise RegistroInmutableError("LogAuditoria es inmutable.")

    def delete(self):
        raise RegistroInmutableError("LogAuditoria es inmutable.")

    def bulk_update(self, objs, fields, batch_size=None):
        raise RegistroInmutableError("LogAuditoria es inmutable.")


class LogAuditoria(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    usuario = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, null=True, blank=True,
        related_name="logs_auditoria", db_column="id_usuario",
    )
    orden = models.ForeignKey(
        "ordenes.OrdenTrabajo", on_delete=models.PROTECT, null=True, blank=True,
        related_name="logs_auditoria", db_column="id_orden",
    )
    accion = models.CharField(max_length=60, db_index=True)
    detalle = models.TextField(blank=True)
    ip_origen = models.GenericIPAddressField(null=True, blank=True)
    timestamp_utc = models.DateTimeField(default=timezone.now, editable=False, db_index=True)

    objects = LogQuerySet.as_manager()

    class Meta:
        db_table = "log_auditoria"
        ordering = ["-timestamp_utc"]

    def save(self, *args, **kwargs):
        if not self._state.adding:
            raise RegistroInmutableError("LogAuditoria es inmutable.")
        super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        raise RegistroInmutableError("LogAuditoria es inmutable.")

    def __str__(self) -> str:
        return f"{self.timestamp_utc:%Y-%m-%d %H:%M:%S} {self.accion}"
