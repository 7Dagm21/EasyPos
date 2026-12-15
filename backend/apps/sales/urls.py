from django.urls import path

from apps.sales.views import checkout_view, sale_list_view

urlpatterns = [
    path("", sale_list_view, name="sales-list"),
    path("checkout/", checkout_view, name="sales-checkout"),
]
