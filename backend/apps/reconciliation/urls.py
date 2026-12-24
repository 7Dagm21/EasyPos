from rest_framework.routers import SimpleRouter

from apps.reconciliation.views import ReconciliationViewSet

router = SimpleRouter()
router.register("", ReconciliationViewSet, basename="reconciliation")

urlpatterns = router.urls
