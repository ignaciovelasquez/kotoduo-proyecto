from rest_framework import serializers

from apps.ordenes import services
from apps.ordenes.models import (
    EtapaOrden, OrdenTrabajo, PlantillaEtapa, PlantillaProducto,
)


class PlantillaEtapaSerializer(serializers.ModelSerializer):
    area = serializers.CharField(source="area.nombre")

    class Meta:
        model = PlantillaEtapa
        fields = ["secuencia", "area", "tiempo_estandar_min"]


class PlantillaSerializer(serializers.ModelSerializer):
    etapas = PlantillaEtapaSerializer(many=True, read_only=True)

    class Meta:
        model = PlantillaProducto
        fields = ["id", "codigo", "nombre", "descripcion", "etapas"]


class EtapaOrdenSerializer(serializers.ModelSerializer):
    area = serializers.CharField(source="area.nombre")
    duracion_min = serializers.SerializerMethodField()

    class Meta:
        model = EtapaOrden
        fields = ["id", "secuencia", "area", "estado_etapa", "tiempo_estandar_min",
                  "inicio_ts", "fin_ts", "duracion_min"]

    def get_duracion_min(self, obj) -> float | None:
        if obj.inicio_ts and obj.fin_ts:
            return round((obj.fin_ts - obj.inicio_ts).total_seconds() / 60, 1)
        return None


class OrdenSerializer(serializers.ModelSerializer):
    plantilla = serializers.SerializerMethodField()
    creador = serializers.CharField(source="creador.nombre")
    arte = serializers.SerializerMethodField()
    etapas = serializers.SerializerMethodField()
    etapa_actual = serializers.SerializerMethodField()
    semaforo = serializers.SerializerMethodField()

    class Meta:
        model = OrdenTrabajo
        fields = ["id", "codigo_ot", "cliente", "cantidad", "estado_general", "plantilla",
                  "fecha_entrega", "notas_tecnicas", "creador", "created_at",
                  "arte", "etapas", "etapa_actual", "semaforo"]

    def get_plantilla(self, obj) -> dict:
        return {"id": str(obj.plantilla_id), "codigo": obj.plantilla.codigo, "nombre": obj.plantilla.nombre}

    def get_arte(self, obj) -> dict | None:
        arte = getattr(obj, "arte", None)
        if arte is None:
            return None
        return {
            "nombre_archivo": arte.nombre_archivo,
            "mime_type": arte.mime_type,
            "tamano_bytes": arte.tamano_bytes,
            "url": arte.url_cdn,
            "sanity_asset_id": arte.sanity_asset_id,
            "almacenamiento": arte.almacenamiento,
            "estado_aprobacion": arte.estado_aprobacion,
            "observacion_rechazo": arte.observacion_rechazo,
            "revisado_por": arte.revisado_por.nombre if arte.revisado_por_id else None,
            "revisado_en": arte.revisado_en,
            "subido_por": arte.subido_por.nombre if arte.subido_por_id else None,
        }

    def get_etapas(self, obj) -> list:
        return EtapaOrdenSerializer(services.etapas_ordenadas(obj), many=True).data

    def get_etapa_actual(self, obj) -> str | None:
        etapa = services.etapa_actual(obj)
        return etapa.area.nombre if etapa else None

    def get_semaforo(self, obj) -> str:
        return services.calcular_semaforo(obj)


class OrdenCrearSerializer(serializers.Serializer):
    cliente = serializers.CharField(max_length=150)
    cantidad = serializers.IntegerField(min_value=1)
    plantilla = serializers.PrimaryKeyRelatedField(queryset=PlantillaProducto.objects.all())
    fecha_entrega = serializers.DateField(required=False, allow_null=True)
    notas_tecnicas = serializers.CharField(required=False, allow_blank=True, max_length=2000)
    arte = serializers.FileField()


class ArteReemplazoSerializer(serializers.Serializer):
    arte = serializers.FileField()


class RechazoSerializer(serializers.Serializer):
    observacion_rechazo = serializers.CharField(min_length=10, max_length=1000)
