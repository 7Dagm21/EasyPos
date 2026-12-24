from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.inventory.views import (
    CategoryViewSet,
    InventoryAlertsViewSet,
    ProductViewSet,
    StockMovementViewSet,
)

router = DefaultRouter()
router.register("categories", CategoryViewSet, basename="inventory-category")
router.register("products", ProductViewSet, basename="inventory-product")
router.register("stock-movements", StockMovementViewSet, basename="inventory-stock-movement")
router.register("alerts", InventoryAlertsViewSet, basename="inventory-alerts")

urlpatterns = [
    path("", include(router.urls)),
]
