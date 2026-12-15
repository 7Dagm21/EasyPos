from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from apps.accounts.views import login_view, me_view

urlpatterns = [
    path("login/", login_view, name="accounts-login"),
    path("refresh/", TokenRefreshView.as_view(), name="accounts-refresh"),
    path("me/", me_view, name="accounts-me"),
]
