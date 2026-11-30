from rest_framework.routers import SimpleRouter

from apps.ordenes.views import OrdenViewSet, PlantillaViewSet

router = SimpleRouter()
router.register("ordenes", OrdenViewSet, basename="orden")
router.register("plantillas", PlantillaViewSet, basename="plantilla")

urlpatterns = router.urls
