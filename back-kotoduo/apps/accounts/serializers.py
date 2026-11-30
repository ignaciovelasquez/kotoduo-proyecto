from rest_framework import serializers

from apps.accounts.models import Usuario


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField(max_length=254)
    password = serializers.CharField(max_length=128, trim_whitespace=False, write_only=True)


class UsuarioSerializer(serializers.ModelSerializer):
    rol = serializers.SerializerMethodField()
    area = serializers.SerializerMethodField()

    class Meta:
        model = Usuario
        fields = ["id", "email", "nombre", "rol", "area"]

    def get_rol(self, obj) -> str:
        return obj.rol.nombre

    def get_area(self, obj) -> str | None:
        return obj.area.nombre if obj.area_id else None
