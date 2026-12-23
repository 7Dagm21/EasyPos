from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.inventory.views import (
    CategoryViewSet,
    InventoryAlertsView,
    ProductViewSet,
    StockMovementViewSet,
)

router = DefaultRouter()
router.register("categories", CategoryViewSet, basename="inventory-category")
router.register("products", ProductViewSet, basename="inventory-product")
router.register("stock-movements", StockMovementViewSet, basename="inventory-stock-movement")

urlpatterns = [
    path("alerts/", InventoryAlertsView.as_view(), name="inventory-alerts"),
    path("", include(router.urls)),
]
