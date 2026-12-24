"""Accounts URLs, under /api/auth/."""

from django.urls import include, path
from rest_framework.routers import SimpleRouter
from rest_framework_simplejwt.views import TokenRefreshView

from apps.accounts.views import (
    AccountViewSet,
    AuthViewSet,
    LoginView,
    MemberViewSet,
    WorkspaceViewSet,
)

router = SimpleRouter()
router.register("workspace/members", MemberViewSet, basename="workspace-member")
router.register("workspaces", WorkspaceViewSet, basename="workspace")
router.register("", AuthViewSet, basename="auth")
router.register("", AccountViewSet, basename="account")

urlpatterns = [
    path("jwt/create/", LoginView.as_view(), name="jwt-create"),
    path("jwt/refresh/", TokenRefreshView.as_view(), name="jwt-refresh"),
    path("", include(router.urls)),
]
