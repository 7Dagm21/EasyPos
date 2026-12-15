from django.urls import path

from apps.sales.views import checkout_view

urlpatterns = [
    path("checkout/", checkout_view, name="sales-checkout"),
]
