"""Accounts URLs."""

from django.urls import path

from apps.accounts.views import (
    VerifiedTokenObtainPairView,
    change_password_view,
    forgot_password_view,
    logout_view,
    profile_me_view,
    register_view,
    resend_otp_view,
    reset_password_view,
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
    path("logout/", logout_view, name="auth-logout"),
    path("change-password/", change_password_view, name="change-password"),
    path("forgot-password/", forgot_password_view, name="forgot-password"),
    path("reset-password/", reset_password_view, name="reset-password"),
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
