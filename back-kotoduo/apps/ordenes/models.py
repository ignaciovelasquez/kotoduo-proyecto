import uuid

from django.conf import settings
from django.db import models


class EstadoGeneral(models.TextChoices):
    PENDIENTE_DISENO = "PENDIENTE_DISENO", "Pendiente de diseño"
    DISENO_RECHAZADO = "DISENO_RECHAZADO", "Diseño rechazado"
    EN_PRODUCCION = "EN_PRODUCCION", "En producción"
    FINALIZADA = "FINALIZADA", "Finalizada"


class EstadoArte(models.TextChoices):
    PENDIENTE = "PENDIENTE", "Pendiente"
    APROBADO = "APROBADO", "Aprobado"
    RECHAZADO = "RECHAZADO", "Rechazado"


class EstadoEtapa(models.TextChoices):
    PENDIENTE = "PENDIENTE", "Pendiente"
    EN_PROCESO = "EN_PROCESO", "En proceso"
    COMPLETADA = "COMPLETADA", "Completada"


class Almacenamiento(models.TextChoices):
    SANITY = "SANITY", "Sanity.io"
    LOCAL = "LOCAL", "Local"


class PlantillaProducto(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    codigo = models.CharField(max_length=20, unique=True)
    nombre = models.CharField(max_length=80, unique=True)
    descripcion = models.CharField(max_length=255, blank=True)

    class Meta:
        db_table = "plantilla_producto"
        ordering = ["nombre"]

    def __str__(self) -> str:
        return self.nombre


class PlantillaEtapa(models.Model):
    """Secuencia de etapas y tiempo estándar de una plantilla (3FN)."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    plantilla = models.ForeignKey(PlantillaProducto, on_delete=models.PROTECT, related_name="etapas")
    area = models.ForeignKey("accounts.Area", on_delete=models.PROTECT, related_name="+")
    secuencia = models.PositiveSmallIntegerField()
    tiempo_estandar_min = models.PositiveIntegerField()

    class Meta:
        db_table = "plantilla_etapa"
        ordering = ["plantilla", "secuencia"]
        constraints = [
            models.UniqueConstraint(fields=["plantilla", "secuencia"], name="uq_plantilla_secuencia"),
            models.CheckConstraint(condition=models.Q(tiempo_estandar_min__gt=0), name="ck_tiempo_estandar_pos"),
        ]


class OrdenTrabajo(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    codigo_ot = models.CharField(max_length=20, unique=True)
    cliente = models.CharField(max_length=150)
    cantidad = models.PositiveIntegerField()
    estado_general = models.CharField(
        max_length=20, choices=EstadoGeneral.choices, default=EstadoGeneral.PENDIENTE_DISENO, db_index=True
    )
    plantilla = models.ForeignKey(PlantillaProducto, on_delete=models.PROTECT, related_name="ordenes")
    creador = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="ordenes_creadas",
        db_column="id_creador",
    )
    fecha_entrega = models.DateField(null=True, blank=True)
    notas_tecnicas = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "orden_trabajo"
        ordering = ["codigo_ot"]
        constraints = [
            models.CheckConstraint(condition=models.Q(cantidad__gt=0), name="ck_orden_cantidad_pos"),
        ]

    def __str__(self) -> str:
        return self.codigo_ot


class DisenoArte(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    orden = models.OneToOneField(OrdenTrabajo, on_delete=models.PROTECT, related_name="arte")
    sanity_asset_id = models.CharField(max_length=200)
    url_cdn = models.CharField(max_length=500)
    almacenamiento = models.CharField(max_length=10, choices=Almacenamiento.choices, default=Almacenamiento.LOCAL)
    nombre_archivo = models.CharField(max_length=150)
    mime_type = models.CharField(max_length=60)
    tamano_bytes = models.BigIntegerField()
    estado_aprobacion = models.CharField(
        max_length=10, choices=EstadoArte.choices, default=EstadoArte.PENDIENTE, db_index=True
    )
    observacion_rechazo = models.TextField(blank=True)
    subido_por = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="artes_subidos",
        db_column="id_subido_por",
    )
    revisado_por = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="artes_revisados",
        null=True, blank=True, db_column="id_revisado_por",
    )
    revisado_en = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "diseno_arte"


class EtapaOrden(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    orden = models.ForeignKey(OrdenTrabajo, on_delete=models.PROTECT, related_name="etapas")
    area = models.ForeignKey("accounts.Area", on_delete=models.PROTECT, related_name="etapas_orden")
    secuencia = models.PositiveSmallIntegerField()
    estado_etapa = models.CharField(
        max_length=12, choices=EstadoEtapa.choices, default=EstadoEtapa.PENDIENTE, db_index=True
    )
    tiempo_estandar_min = models.PositiveIntegerField()
    inicio_ts = models.DateTimeField(null=True, blank=True)
    fin_ts = models.DateTimeField(null=True, blank=True)
    completada_por = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="etapas_completadas",
        null=True, blank=True, db_column="id_completada_por",
    )

    class Meta:
        db_table = "etapa_orden"
        ordering = ["orden", "secuencia"]
        constraints = [
            models.UniqueConstraint(fields=["orden", "secuencia"], name="uq_orden_secuencia"),
        ]
