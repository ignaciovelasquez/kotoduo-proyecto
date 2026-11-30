from django.db.models import Prefetch
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.auditoria.services import registrar
from apps.core.permissions import IsAdmin, IsAdminOrOperario, IsAdminOrVendedor, es_operario
from apps.core.utils import get_client_ip
from apps.ordenes import services
from apps.ordenes.models import EstadoArte, EstadoEtapa, EstadoGeneral, EtapaOrden, OrdenTrabajo, PlantillaEtapa, PlantillaProducto
from apps.ordenes.serializers import (
    ArteReemplazoSerializer, OrdenCrearSerializer, OrdenSerializer, PlantillaSerializer, RechazoSerializer,
)


def ordenes_queryset():
    return (
        OrdenTrabajo.objects.select_related("plantilla", "creador", "arte", "arte__revisado_por", "arte__subido_por")
        .prefetch_related(
            Prefetch("etapas", queryset=EtapaOrden.objects.select_related("area").order_by("secuencia"))
        )
    )


class PlantillaViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = PlantillaProducto.objects.prefetch_related(
        Prefetch("etapas", queryset=PlantillaEtapa.objects.select_related("area").order_by("secuencia"))
    )
    serializer_class = PlantillaSerializer
    pagination_class = None


class OrdenViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    serializer_class = OrdenSerializer
    pagination_class = None
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def get_permissions(self):
        if self.action in ("create", "reemplazar_arte"):
            return [IsAdminOrVendedor()]
        if self.action in ("aprobar", "rechazar"):
            return [IsAdmin()]
        if self.action == "avanzar":
            return [IsAdminOrOperario()]
        return [IsAuthenticated()]

    # -- consultas ---------------------------------------------------------- #
    def get_queryset(self):
        qs = ordenes_queryset()
        if self.action != "list":
            return qs
        user = self.request.user
        p = self.request.query_params

        if p.get("codigo"):
            qs = qs.filter(codigo_ot__icontains=p["codigo"])  # parametrizado por el ORM
        if p.get("cliente"):
            qs = qs.filter(cliente__icontains=p["cliente"])
        if p.get("estado") in EstadoGeneral.values:
            qs = qs.filter(estado_general=p["estado"])
        if p.get("arte") in EstadoArte.values:
            qs = qs.filter(arte__estado_aprobacion=p["arte"])

        if es_operario(user):
            # Cola del operario: etapa activa en SU área y arte APROBADO (Quality Gate).
            return qs.filter(
                etapas__estado_etapa=EstadoEtapa.EN_PROCESO,
                etapas__area=user.area,
                arte__estado_aprobacion=EstadoArte.APROBADO,
            ).distinct()

        area = p.get("area")
        cola = p.get("cola") in ("1", "true", "True")
        if area or cola:
            filtros = {"etapas__estado_etapa": EstadoEtapa.EN_PROCESO}
            if area:
                filtros["etapas__area__nombre"] = area
            if cola:
                filtros["arte__estado_aprobacion"] = EstadoArte.APROBADO
            qs = qs.filter(**filtros).distinct()
        return qs

    def get_object(self):
        orden = super().get_object()
        user = self.request.user
        if es_operario(user) and not any(e.area_id == user.area_id for e in orden.etapas.all()):
            registrar(user, "ACCESO_DENEGADO_403", orden=orden, ip=get_client_ip(self.request),
                      detalle="Operario consultó/operó una orden fuera de su área.")
            raise PermissionDenied("Esta orden no pertenece a tu área.")
        return orden

    def _respuesta(self, orden, codigo=status.HTTP_200_OK):
        orden = ordenes_queryset().get(pk=orden.pk)
        return Response(OrdenSerializer(orden, context=self.get_serializer_context()).data, status=codigo)

    # -- acciones ----------------------------------------------------------- #
    @extend_schema(
        summary="Listar órdenes",
        parameters=[
            OpenApiParameter("codigo", str, required=False, description="Búsqueda parcial por código OT"),
            OpenApiParameter("cliente", str, required=False),
            OpenApiParameter("estado", str, required=False),
            OpenApiParameter("arte", str, required=False, description="PENDIENTE | APROBADO | RECHAZADO"),
            OpenApiParameter("area", str, required=False, description="Área de la etapa activa"),
            OpenApiParameter("cola", bool, required=False, description="Solo etapa activa con arte aprobado"),
        ],
    )
    def list(self, request, *args, **kwargs):
        return super().list(request, *args, **kwargs)

    @extend_schema(request={"multipart/form-data": OrdenCrearSerializer}, responses={201: OrdenSerializer},
                   summary="Crear orden de trabajo con arte (400 datos / 413 tamaño / 415 firma)")
    def create(self, request):
        ser = OrdenCrearSerializer(data=request.data)
        ser.is_valid(raise_exception=True)  # 400 si cantidad <= 0, cliente vacío, etc.
        datos = ser.validated_data
        ip = get_client_ip(request)
        meta = services.procesar_arte_subida(datos["arte"], request.user, ip)  # 413 / 415
        orden = services.crear_orden(
            creador=request.user, cliente=datos["cliente"], cantidad=datos["cantidad"],
            plantilla=datos["plantilla"], fecha_entrega=datos.get("fecha_entrega"),
            notas=datos.get("notas_tecnicas", ""), arte_meta=meta, ip=ip,
        )
        return self._respuesta(orden, status.HTTP_201_CREATED)

    @extend_schema(request={"multipart/form-data": ArteReemplazoSerializer}, responses=OrdenSerializer,
                   summary="Reemplazar arte (tras rechazo)")
    @action(detail=True, methods=["post"], url_path="arte")
    def reemplazar_arte(self, request, pk=None):
        orden = self.get_object()
        ser = ArteReemplazoSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        ip = get_client_ip(request)
        meta = services.procesar_arte_subida(ser.validated_data["arte"], request.user, ip)
        services.reemplazar_arte(orden, request.user, meta, ip)
        return self._respuesta(orden)

    @extend_schema(request=None, responses=OrdenSerializer, summary="Quality Gate: aprobar arte (Admin)")
    @action(detail=True, methods=["post"])
    def aprobar(self, request, pk=None):
        orden = self.get_object()
        services.aprobar_arte(orden, request.user, get_client_ip(request))
        return self._respuesta(orden)

    @extend_schema(request=RechazoSerializer, responses=OrdenSerializer,
                   summary="Quality Gate: rechazar arte con observación >= 10 caracteres (Admin)")
    @action(detail=True, methods=["post"])
    def rechazar(self, request, pk=None):
        orden = self.get_object()
        ser = RechazoSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        services.rechazar_arte(orden, request.user, ser.validated_data["observacion_rechazo"],
                               get_client_ip(request))
        return self._respuesta(orden)

    @extend_schema(request=None, responses=OrdenSerializer,
                   summary="Finalizar etapa activa (403 fuera de área / 409 sin arte aprobado)")
    @action(detail=True, methods=["patch"])
    def avanzar(self, request, pk=None):
        orden = self.get_object()
        services.avanzar_etapa(orden, request.user, get_client_ip(request))
        return self._respuesta(orden)
