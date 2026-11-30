import csv

from django.http import HttpResponse
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework.generics import ListAPIView
from rest_framework.views import APIView

from apps.auditoria.models import LogAuditoria
from apps.auditoria.serializers import LogAuditoriaSerializer
from apps.auditoria.services import registrar
from apps.core.permissions import IsAdmin
from apps.core.utils import get_client_ip

LIMITE_DEFECTO = 500
LIMITE_MAXIMO = 5000


def _filtrar(request):
    qs = LogAuditoria.objects.select_related("usuario__rol", "orden")
    p = request.query_params
    if p.get("accion"):
        qs = qs.filter(accion__iexact=p["accion"])
    if p.get("orden"):
        qs = qs.filter(orden__codigo_ot__icontains=p["orden"])
    if p.get("usuario"):
        qs = qs.filter(usuario__email__icontains=p["usuario"])
    return qs


class AuditoriaListView(ListAPIView):
    """GET /api/auditoria/ — SOLO LECTURA. PATCH/PUT/DELETE/POST => 405."""

    serializer_class = LogAuditoriaSerializer
    permission_classes = [IsAdmin]
    pagination_class = None

    @extend_schema(
        summary="Logs de auditoría (inmutables, solo lectura)",
        parameters=[
            OpenApiParameter("accion", str, required=False),
            OpenApiParameter("orden", str, required=False),
            OpenApiParameter("usuario", str, required=False),
            OpenApiParameter("limit", int, required=False),
        ],
    )
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)

    def get_queryset(self):
        try:
            limite = int(self.request.query_params.get("limit", LIMITE_DEFECTO))
        except ValueError:
            limite = LIMITE_DEFECTO
        limite = max(1, min(limite, LIMITE_MAXIMO))
        return _filtrar(self.request)[:limite]


def _celda_segura(valor) -> str:
    """Neutraliza inyección de fórmulas en Excel/Sheets (CSV injection)."""
    texto = "" if valor is None else str(valor)
    if texto and texto[0] in ("=", "+", "-", "@", "\t", "\r"):
        return "'" + texto
    return texto


class AuditoriaExportView(APIView):
    """GET /api/auditoria/exportar/ — descarga CSV."""

    permission_classes = [IsAdmin]

    @extend_schema(summary="Exportar auditoría a CSV", responses={(200, "text/csv"): bytes})
    def get(self, request):
        respuesta = HttpResponse(content_type="text/csv; charset=utf-8")
        respuesta["Content-Disposition"] = 'attachment; filename="kotoduo_auditoria.csv"'
        respuesta.write("\ufeff")  # BOM para Excel
        writer = csv.writer(respuesta)
        writer.writerow(["timestamp_utc", "usuario", "rol", "accion", "orden", "detalle", "ip_origen"])
        for log in _filtrar(request).iterator():
            writer.writerow([
                log.timestamp_utc.strftime("%Y-%m-%d %H:%M:%S"),
                _celda_segura(log.usuario.email if log.usuario_id else ""),
                _celda_segura(log.usuario.rol.nombre if log.usuario_id else ""),
                _celda_segura(log.accion),
                _celda_segura(log.orden.codigo_ot if log.orden_id else ""),
                _celda_segura(log.detalle),
                _celda_segura(log.ip_origen),
            ])
        registrar(request.user, "AUDITORIA_EXPORTADA", ip=get_client_ip(request))
        return respuesta
