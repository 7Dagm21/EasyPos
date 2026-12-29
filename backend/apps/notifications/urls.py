"""URL routes for EasyPOS in-app notifications."""

from rest_framework.routers import SimpleRouter

from apps.notifications.views import NotificationViewSet

router = SimpleRouter()
router.register("", NotificationViewSet, basename="notifications")

urlpatterns = router.urls
