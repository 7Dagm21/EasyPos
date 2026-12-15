from django.urls import path

from apps.inventory.views import product_detail_view, product_list_create_view

urlpatterns = [
    path("products/", product_list_create_view, name="inventory-products"),
    path("products/<str:sku>/", product_detail_view, name="inventory-product-detail"),
]
