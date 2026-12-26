from rest_framework.routers import SimpleRouter

from apps.reconciliation.views import CashierShiftViewSet, ReconciliationViewSet

router = SimpleRouter()
router.register("shifts", CashierShiftViewSet, basename="shifts")
router.register("", ReconciliationViewSet, basename="reconciliation")

urlpatterns = router.urls
