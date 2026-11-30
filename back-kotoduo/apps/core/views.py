from django.db.models import Q
from drf_spectacular.utils import extend_schema
from rest_framework.decorators import api_view, authentication_classes, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.permissions import IsAdminOrVendedor


@extend_schema(exclude=True)
@api_view(["GET"])
@authentication_classes([])
@permission_classes([AllowAny])
def health(request):
    """Healthcheck para Railway."""
    return Response({"status": "ok"})


class KpiView(APIView):
    """KPIs del Tablero Gerencial (UI-06)."""

    permission_classes = [IsAdminOrVendedor]

    @extend_schema(summary="KPIs del tablero gerencial", responses={200: dict})
    def get(self, request):
        from apps.insumos.models import AlertaInsumo
        from apps.ordenes.models import DisenoArte, EstadoArte, EstadoGeneral, EtapaOrden, OrdenTrabajo

        activas = OrdenTrabajo.objects.exclude(estado_general=EstadoGeneral.FINALIZADA).count()
        pendientes = DisenoArte.objects.filter(estado_aprobacion=EstadoArte.PENDIENTE).count()
        alertas_criticas = AlertaInsumo.objects.filter(
            Q(estado="ACTIVA") & Q(nivel="CRITICO")
        ).count()

        por_area: dict[str, list[float]] = {}
        todos: list[float] = []
        cerradas = EtapaOrden.objects.filter(inicio_ts__isnull=False, fin_ts__isnull=False).values_list(
            "area__nombre", "inicio_ts", "fin_ts"
        )
        for area, inicio, fin in cerradas:
            minutos = (fin - inicio).total_seconds() / 60
            por_area.setdefault(area, []).append(minutos)
            todos.append(minutos)

        return Response(
            {
                "ordenes_activas": activas,
                "artes_pendientes": pendientes,
                "alertas_criticas_stock": alertas_criticas,
                "tiempo_promedio_etapa_min": round(sum(todos) / len(todos), 1) if todos else 0,
                "tiempo_promedio_por_area_min": {
                    area: round(sum(v) / len(v), 1) for area, v in sorted(por_area.items())
                },
            }
        )
