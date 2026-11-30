from rest_framework import serializers

from apps.accounts.models import Area
from apps.insumos import services
from apps.insumos.models import AlertaInsumo, EstadoAlerta, Insumo, NivelAlerta


class InsumoSerializer(serializers.ModelSerializer):
    demanda_cola = serializers.SerializerMethodField()
    reposicion_sugerida = serializers.SerializerMethodField()

    class Meta:
        model = Insumo
        fields = ["id", "nombre", "unidad", "stock_actual", "demanda_cola", "reposicion_sugerida"]

    def _calculo(self, obj):
        if not hasattr(obj, "_calculo_cache"):
            obj._calculo_cache = services.calcular_reposicion(obj)
        return obj._calculo_cache

    def get_demanda_cola(self, obj) -> float:
        return float(self._calculo(obj)["demanda_cola"])

    def get_reposicion_sugerida(self, obj) -> float:
        return float(self._calculo(obj)["cantidad_sugerida"])


class AlertaInsumoSerializer(serializers.ModelSerializer):
    insumo_nombre = serializers.CharField(source="insumo.nombre", read_only=True)
    unidad = serializers.CharField(source="insumo.unidad", read_only=True)
    stock_actual = serializers.DecimalField(source="insumo.stock_actual", max_digits=12, decimal_places=2, read_only=True)
    area = serializers.CharField(source="area.nombre", read_only=True)
    reportada_por = serializers.CharField(source="reportada_por.nombre", read_only=True)
    comprada_por = serializers.SerializerMethodField()
    cantidad_sugerida = serializers.SerializerMethodField()
    desglose = serializers.SerializerMethodField()

    class Meta:
        model = AlertaInsumo
        fields = ["id", "insumo", "insumo_nombre", "unidad", "stock_actual", "area", "nivel", "estado",
                  "cantidad_sugerida", "desglose", "nota", "reportada_por", "created_at",
                  "comprada_por", "comprada_en", "cantidad_comprada"]

    def get_comprada_por(self, obj) -> str | None:
        return obj.comprada_por.nombre if obj.comprada_por_id else None

    def _calculo(self, obj):
        if not hasattr(obj, "_calculo_cache"):
            obj._calculo_cache = services.calcular_reposicion(obj.insumo)
        return obj._calculo_cache

    def get_cantidad_sugerida(self, obj) -> float:
        # ACTIVA: recalculada en vivo con las órdenes en cola; COMPRADA: valor histórico.
        if obj.estado == EstadoAlerta.ACTIVA:
            return float(self._calculo(obj)["cantidad_sugerida"])
        return float(obj.cantidad_sugerida)

    def get_desglose(self, obj) -> list:
        return self._calculo(obj)["desglose"] if obj.estado == EstadoAlerta.ACTIVA else []


class AlertaCrearSerializer(serializers.Serializer):
    insumo = serializers.PrimaryKeyRelatedField(queryset=Insumo.objects.all())
    nivel = serializers.ChoiceField(choices=NivelAlerta.choices)
    nota = serializers.CharField(required=False, allow_blank=True, max_length=300)
    area = serializers.SlugRelatedField(slug_field="nombre", queryset=Area.objects.all(), required=False)


class CompraSerializer(serializers.Serializer):
    cantidad = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=0, required=False)
