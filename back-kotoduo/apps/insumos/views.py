from django.db.models import Q
from drf_spectacular.utils import extend_schema
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.core.permissions import IsAdmin, es_operario
from apps.core.utils import get_client_ip
from apps.insumos import services
from apps.insumos.models import AlertaInsumo, Insumo
from apps.insumos.serializers import (
    AlertaCrearSerializer, AlertaInsumoSerializer, CompraSerializer, InsumoSerializer,
)


class InsumoViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Insumo.objects.prefetch_related("consumos__plantilla", "consumos__area")
    serializer_class = InsumoSerializer
    pagination_class = None


class AlertaInsumoViewSet(mixins.ListModelMixin, mixins.CreateModelMixin, viewsets.GenericViewSet):
    serializer_class = AlertaInsumoSerializer
    pagination_class = None

    def get_permissions(self):
        if self.action == "comprar":
            return [IsAdmin()]
        return [IsAuthenticated()]

    def get_queryset(self):
        qs = AlertaInsumo.objects.select_related("insumo", "area", "reportada_por", "comprada_por")
        user = self.request.user
        if es_operario(user):  # un operario solo ve las alertas de su área
            qs = qs.filter(Q(area=user.area))
        estado = self.request.query_params.get("estado")
        if estado in ("ACTIVA", "COMPRADA"):
            qs = qs.filter(estado=estado)
        return qs

    @extend_schema(request=AlertaCrearSerializer, responses={201: AlertaInsumoSerializer},
                   summary="Reportar bajo stock de un insumo")
    def create(self, request, *args, **kwargs):
        ser = AlertaCrearSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        d = ser.validated_data
        user = request.user
        area = user.area if user.area_id else d.get("area")
        if es_operario(user):
            area = user.area  # el operario no puede reportar a nombre de otra área
        alerta = services.reportar_alerta(
            usuario=user, insumo=d["insumo"], area=area, nivel=d["nivel"],
            nota=d.get("nota", ""), ip=get_client_ip(request),
        )
        alerta = self.get_queryset().get(pk=alerta.pk) if es_operario(user) else \
            AlertaInsumo.objects.select_related("insumo", "area", "reportada_por", "comprada_por").get(pk=alerta.pk)
        return Response(AlertaInsumoSerializer(alerta).data, status=status.HTTP_201_CREATED)

    @extend_schema(request=CompraSerializer, responses=AlertaInsumoSerializer,
                   summary="Marcar alerta como comprada (Admin). Suma al stock.")
    @action(detail=True, methods=["post"])
    def comprar(self, request, pk=None):
        alerta = self.get_object()
        ser = CompraSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        services.marcar_comprada(alerta, request.user, ser.validated_data.get("cantidad"),
                                 ip=get_client_ip(request))
        alerta.refresh_from_db()
        return Response(AlertaInsumoSerializer(alerta).data)
