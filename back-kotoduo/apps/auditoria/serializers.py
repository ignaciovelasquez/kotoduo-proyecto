from rest_framework import serializers

from apps.auditoria.models import LogAuditoria


class LogAuditoriaSerializer(serializers.ModelSerializer):
    usuario_email = serializers.SerializerMethodField()
    usuario_rol = serializers.SerializerMethodField()
    orden_codigo = serializers.SerializerMethodField()

    class Meta:
        model = LogAuditoria
        fields = ["id", "timestamp_utc", "usuario_email", "usuario_rol", "accion",
                  "orden_codigo", "detalle", "ip_origen"]
        read_only_fields = fields

    def get_usuario_email(self, obj) -> str | None:
        return obj.usuario.email if obj.usuario_id else None

    def get_usuario_rol(self, obj) -> str | None:
        return obj.usuario.rol.nombre if obj.usuario_id else None

    def get_orden_codigo(self, obj) -> str | None:
        return obj.orden.codigo_ot if obj.orden_id else None
