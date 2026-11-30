from rest_framework.routers import SimpleRouter

from apps.insumos.views import AlertaInsumoViewSet, InsumoViewSet

router = SimpleRouter()
router.register("insumos", InsumoViewSet, basename="insumo")
router.register("alertas-insumo", AlertaInsumoViewSet, basename="alerta-insumo")

urlpatterns = router.urls
