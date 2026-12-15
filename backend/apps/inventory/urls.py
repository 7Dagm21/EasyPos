from django.urls import path

from apps.inventory.views import product_list_view

urlpatterns = [
    path("products/", product_list_view, name="inventory-products"),
]
