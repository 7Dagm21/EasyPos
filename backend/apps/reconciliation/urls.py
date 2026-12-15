from django.urls import path

from apps.reconciliation.views import reconciliation_summary_view

urlpatterns = [
    path("summary/", reconciliation_summary_view, name="reconciliation-summary"),
]
