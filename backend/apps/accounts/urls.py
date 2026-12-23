"""Accounts URLs."""

from django.urls import path

from apps.accounts.views import (
    VerifiedTokenObtainPairView,
    profile_me_view,
    register_view,
    resend_otp_view,
    verify_otp_view,
    workspace_detail_view,
    workspace_me_view,
    workspace_member_detail_view,
    workspace_members_view,
)

urlpatterns = [
    path("register/", register_view, name="auth-register"),
    path("verify-otp/", verify_otp_view, name="auth-verify-otp"),
    path("resend-otp/", resend_otp_view, name="auth-resend-otp"),
    path("jwt/create/", VerifiedTokenObtainPairView.as_view(), name="jwt-create"),
    path("profile/", profile_me_view, name="profile-me"),
    path("workspace/", workspace_me_view, name="workspace-me"),
    path("workspace/members/", workspace_members_view, name="workspace-members"),
    path(
        "workspace/members/<int:member_id>/",
        workspace_member_detail_view,
        name="workspace-member-detail",
    ),
    path("workspaces/<int:workspace_id>/", workspace_detail_view, name="workspace-detail"),
]
