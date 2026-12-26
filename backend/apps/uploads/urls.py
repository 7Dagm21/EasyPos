from rest_framework.routers import SimpleRouter

from apps.uploads.views import UploadViewSet

router = SimpleRouter()
router.register("", UploadViewSet, basename="upload")

urlpatterns = router.urls
