"""Accounts URLs."""

from django.urls import path

from apps.accounts.views import (
    VerifiedTokenObtainPairView,
    register_view,
    resend_otp_view,
    verify_otp_view,
)

urlpatterns = [
    path("register/", register_view, name="auth-register"),
    path("verify-otp/", verify_otp_view, name="auth-verify-otp"),
    path("resend-otp/", resend_otp_view, name="auth-resend-otp"),
    path("jwt/create/", VerifiedTokenObtainPairView.as_view(), name="jwt-create"),
]
