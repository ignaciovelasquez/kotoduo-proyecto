from django.urls import path

from apps.auditoria import views

urlpatterns = [
    path("exportar/", views.AuditoriaExportView.as_view(), name="auditoria-exportar"),
    path("", views.AuditoriaListView.as_view(), name="auditoria-list"),
]
