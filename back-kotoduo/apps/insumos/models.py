import uuid

from django.conf import settings
from django.db import models


class NivelAlerta(models.TextChoices):
    BAJO = "BAJO", "Bajo"
    CRITICO = "CRITICO", "Crítico"


class EstadoAlerta(models.TextChoices):
    ACTIVA = "ACTIVA", "Activa"
    COMPRADA = "COMPRADA", "Comprada"


class Insumo(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    nombre = models.CharField(max_length=100, unique=True)
    unidad = models.CharField(max_length=10)
    stock_actual = models.DecimalField(max_digits=12, decimal_places=2, default=0)

    class Meta:
        db_table = "insumo"
        ordering = ["nombre"]
        constraints = [
            models.CheckConstraint(condition=models.Q(stock_actual__gte=0), name="ck_insumo_stock_no_neg"),
        ]

    def __str__(self) -> str:
        return self.nombre


class ConsumoInsumo(models.Model):
    """Consumo de un insumo por unidad de orden, según plantilla y área (3FN)."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    insumo = models.ForeignKey(Insumo, on_delete=models.PROTECT, related_name="consumos")
    plantilla = models.ForeignKey("ordenes.PlantillaProducto", on_delete=models.PROTECT, related_name="consumos")
    area = models.ForeignKey("accounts.Area", on_delete=models.PROTECT, related_name="+")
    cantidad_por_unidad = models.DecimalField(max_digits=10, decimal_places=4)

    class Meta:
        db_table = "consumo_insumo"
        constraints = [
            models.UniqueConstraint(fields=["insumo", "plantilla", "area"], name="uq_consumo_insumo"),
            models.CheckConstraint(condition=models.Q(cantidad_por_unidad__gt=0), name="ck_consumo_pos"),
        ]


class AlertaInsumo(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    insumo = models.ForeignKey(Insumo, on_delete=models.PROTECT, related_name="alertas")
    area = models.ForeignKey("accounts.Area", on_delete=models.PROTECT, related_name="alertas_insumo")
    nivel = models.CharField(max_length=8, choices=NivelAlerta.choices)
    estado = models.CharField(max_length=10, choices=EstadoAlerta.choices, default=EstadoAlerta.ACTIVA, db_index=True)
    cantidad_sugerida = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    nota = models.CharField(max_length=300, blank=True)
    reportada_por = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="alertas_reportadas",
        db_column="id_reportada_por",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    comprada_por = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="alertas_compradas",
        null=True, blank=True, db_column="id_comprada_por",
    )
    comprada_en = models.DateTimeField(null=True, blank=True)
    cantidad_comprada = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)

    class Meta:
        db_table = "alerta_insumo"
        ordering = ["-created_at"]
