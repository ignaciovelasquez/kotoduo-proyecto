from django.conf import settings
from django.urls import include, path, re_path
from django.views.static import serve
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView
from rest_framework.permissions import AllowAny

from apps.core.permissions import IsAdmin
from apps.core.views import KpiView, health

_docs_perm = [AllowAny] if settings.DOCS_PUBLIC else [IsAdmin]

urlpatterns = [
    path("api/health/", health, name="health"),
    path("api/schema/", SpectacularAPIView.as_view(permission_classes=_docs_perm,
                                                    authentication_classes=[]), name="schema"),
    path("api/docs/", SpectacularSwaggerView.as_view(url_name="schema",
                                                      permission_classes=_docs_perm,
                                                      authentication_classes=[]), name="docs"),
    path("api/auth/", include("apps.accounts.urls")),
    path("api/dashboard/kpis/", KpiView.as_view(), name="kpis"),
    path("api/auditoria/", include("apps.auditoria.urls")),
    path("api/", include("apps.ordenes.urls")),
    path("api/", include("apps.insumos.urls")),
]

if settings.SERVE_LOCAL_MEDIA:
    urlpatterns += [
        re_path(r"^media/(?P<path>.*)$", serve, {"document_root": settings.MEDIA_ROOT}),
    ]
