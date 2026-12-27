"""ViewSets for sign-up and sign-in, the signed-in user's account, and their store."""

from django.contrib.auth import get_user_model
from drf_spectacular.utils import extend_schema
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework_simplejwt.views import TokenObtainPairView

from apps.accounts.models import EmailOTP, Workspace, WorkspaceMembership
from apps.accounts.permissions import (
    CanManageMembers,
    WorkspacePermission,
    get_user_workspace,
)
from apps.accounts.serializers import (
    EmailChangeSerializer,
    EmailConfirmSerializer,
    ForgotPasswordSerializer,
    LoginCodeSerializer,
    LoginMethodsSerializer,
    LoginResendSerializer,
    LogoutSerializer,
    MemberCreateSerializer,
    MemberHistorySerializer,
    MemberSerializer,
    MemberUpdateSerializer,
    NewsletterSerializer,
    OverviewPeriodSerializer,
    OverviewSerializer,
    OTPConfirmSerializer,
    OTPDisableSerializer,
    OTPStartSerializer,
    PasswordChangeSerializer,
    PasswordResetSerializer,
    PhoneSerializer,
    ProfileUpdateSerializer,
    RegisterSerializer,
    UserSerializer,
    WorkspaceSerializer,
    new_tokens,
    open_workspace,
    own_profile,
    sign_in,
)
from apps.accounts.throttles import (
    AccountThrottle,
    LoginThrottle,
    NewsletterThrottle,
    PasswordResetThrottle,
    PublicAuthThrottle,
    ThrottledMessageMixin,
)

User = get_user_model()


class LoginView(ThrottledMessageMixin, TokenObtainPairView):
    """SimpleJWT's view with request limits. Its serializers are set in SIMPLE_JWT."""

    throttle_classes = [LoginThrottle, PublicAuthThrottle]


class ActionSerializerMixin(viewsets.GenericViewSet):
    """Pick the serializer by action name, falling back to `serializer_class`."""

    serializer_classes: dict = {}

    def get_serializer_class(self):
        return self.serializer_classes.get(self.action, self.serializer_class)

    def save(self, request, instance=None):
        """Validate the request and return what the serializer saved."""
        serializer = self.get_serializer(instance, data=request.data)
        serializer.is_valid(raise_exception=True)
        return serializer.save()


class AuthViewSet(ThrottledMessageMixin, ActionSerializerMixin, viewsets.GenericViewSet):
    """Everything that works without signing in, except the token endpoints."""

    # Ignore any token sent along, so an expired one can't block these endpoints.
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [PublicAuthThrottle]
    serializer_classes = {
        "register": RegisterSerializer,
        "login_otp": LoginCodeSerializer,
        "resend_login_otp": LoginResendSerializer,
        "forgot_password": ForgotPasswordSerializer,
        "reset_password": PasswordResetSerializer,
        "logout": LogoutSerializer,
        "newsletter": NewsletterSerializer,
    }

    @action(detail=False, methods=["post"])
    def register(self, request):
        """Creates the account and its store, and signs in."""
        return Response(sign_in(self.save(request)), status=status.HTTP_201_CREATED)

    @action(detail=False, methods=["post"], url_path="login-otp")
    def login_otp(self, request):
        """The second step of signing in, for users who turned on sign-in codes."""
        return Response(self.save(request))

    @action(detail=False, methods=["post"], url_path="login-otp/resend")
    def resend_login_otp(self, request):
        return Response(self.save(request).dev_payload())

    @action(
        detail=False,
        methods=["post"],
        url_path="forgot-password",
        throttle_classes=[PasswordResetThrottle, PublicAuthThrottle],
    )
    def forgot_password(self, request):
        """Answers the same way whether or not the account exists."""
        self.save(request)
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=False, methods=["post"], url_path="reset-password")
    def reset_password(self, request):
        self.save(request)
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=False, methods=["post"], throttle_classes=[])
    def logout(self, request):
        self.save(request)
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=False, methods=["post"], throttle_classes=[NewsletterThrottle])
    def newsletter(self, request):
        """Answers the same way whether or not the address was already on the list."""
        self.save(request)
        return Response(status=status.HTTP_204_NO_CONTENT)


class AccountViewSet(ThrottledMessageMixin, ActionSerializerMixin, viewsets.GenericViewSet):
    """The signed-in user's own details, password, and ways to sign in."""

    serializer_class = UserSerializer
    serializer_classes = {
        "update_profile": ProfileUpdateSerializer,
        "email": EmailChangeSerializer,
        "confirm_email": EmailConfirmSerializer,
        "change_password": PasswordChangeSerializer,
        "phone": PhoneSerializer,
        "login_methods": LoginMethodsSerializer,
        "otp": OTPStartSerializer,
        "confirm_otp": OTPConfirmSerializer,
        "disable_otp": OTPDisableSerializer,
    }

    def user_response(self) -> Response:
        # Read again: the serializers change the profile and email behind the request's user.
        user = User.objects.get(pk=self.request.user.pk)
        return Response(UserSerializer(user).data)

    @action(detail=False)
    def profile(self, request):
        return self.user_response()

    @profile.mapping.patch
    def update_profile(self, request):
        self.save(request, request.user)
        return self.user_response()

    @action(detail=False, methods=["post"], throttle_classes=[AccountThrottle])
    def email(self, request):
        """Start changing the email. The old one keeps working until the new one is confirmed."""
        code = self.save(request)
        return Response({"user": UserSerializer(request.user).data, **code.dev_payload()})

    @email.mapping.delete
    def cancel_email(self, request):
        EmailOTP.objects.pending_change(request.user).update(is_used=True)
        return self.user_response()

    @action(
        detail=False,
        methods=["post"],
        url_path="email/confirm",
        throttle_classes=[AccountThrottle],
    )
    def confirm_email(self, request):
        self.save(request)
        return self.user_response()

    @action(
        detail=False,
        methods=["post"],
        url_path="email/resend",
        throttle_classes=[AccountThrottle],
    )
    def resend_email(self, request):
        pending = EmailOTP.objects.pending_change(request.user).first()
        if pending is None:
            raise ValidationError({"detail": "There is no email change to confirm."})
        return Response(EmailOTP.objects.issue(request.user, pending.email).dev_payload())

    @action(
        detail=False,
        methods=["post"],
        url_path="change-password",
        throttle_classes=[AccountThrottle],
    )
    def change_password(self, request):
        """Ends every other session and returns new tokens so this one continues."""
        self.save(request)
        return Response(new_tokens(request.user))

    @action(detail=False, methods=["post"], throttle_classes=[AccountThrottle])
    def phone(self, request):
        """Change or, when blank, remove the number. Turns sign-in codes off."""
        self.save(request, own_profile(request.user))
        return self.user_response()

    @action(detail=False, methods=["patch"], url_path="login-methods")
    def login_methods(self, request):
        self.save(request, own_profile(request.user))
        return self.user_response()

    @action(detail=False, methods=["post"], throttle_classes=[AccountThrottle])
    def otp(self, request):
        """Text a code to the user's phone. Confirming it turns sign-in codes on."""
        return Response(self.save(request).dev_payload())

    @action(
        detail=False, methods=["post"], url_path="otp/confirm", throttle_classes=[AccountThrottle]
    )
    def confirm_otp(self, request):
        self.save(request)
        return self.user_response()

    @action(
        detail=False, methods=["post"], url_path="otp/disable", throttle_classes=[AccountThrottle]
    )
    def disable_otp(self, request):
        self.save(request)
        return self.user_response()


class WorkspaceViewSet(ActionSerializerMixin, viewsets.ModelViewSet):
    """The user's stores. POST creates one and opens it."""

    http_method_names = ["get", "post", "patch", "head", "options"]
    permission_classes = [IsAuthenticated, WorkspacePermission]
    serializer_class = WorkspaceSerializer
    lookup_field = "workspace_id"

    def get_queryset(self):
        return WorkspaceMembership.objects.usable_by(self.request.user).select_related(
            "workspace__owner__profile"
        )

    def get_serializer_context(self) -> dict:
        membership = WorkspaceMembership.objects.for_user(self.request.user)
        open_id = membership.workspace_id if membership else None
        return {**super().get_serializer_context(), "open_id": open_id}

    def create(self, request, *args, **kwargs):
        membership = self.save(request)
        # A new serializer, because the open store has changed.
        return Response(self.get_serializer(membership).data, status=status.HTTP_201_CREATED)

    @extend_schema(parameters=[OverviewPeriodSerializer], responses=OverviewSerializer)
    @action(detail=False)
    def overview(self, request):
        """Totals across the stores the user owns or manages, for the last 1, 7, or 30 days."""
        period = OverviewPeriodSerializer(data=request.query_params)
        period.is_valid(raise_exception=True)
        totals = Workspace.objects.overview(request.user, period.validated_data["days"])
        return Response(OverviewSerializer(totals).data)

    @extend_schema(request=None, responses=UserSerializer)
    @action(detail=True, methods=["post"])
    def open(self, request, workspace_id=None):
        """Switch to the store, on every device the user is signed in on."""
        open_workspace(request.user, self.get_object().workspace)
        return Response(UserSerializer(request.user).data)

    @extend_schema(responses=MemberSerializer(many=True))
    @action(detail=True)
    def members(self, request, workspace_id=None):
        """The store's people, to look at. `workspace/members/` manages those of the open store."""
        members = self.get_object().workspace.memberships.with_people()
        return Response(MemberSerializer(members, many=True).data)


class HistoryPagination(PageNumberPagination):
    page_size = 10


class MemberViewSet(ActionSerializerMixin, viewsets.ModelViewSet):
    """The people in the user's store."""

    http_method_names = ["get", "post", "patch", "delete", "head", "options"]
    permission_classes = [IsAuthenticated, CanManageMembers]
    serializer_class = MemberSerializer
    serializer_classes = {
        "create": MemberCreateSerializer,
        "partial_update": MemberUpdateSerializer,
    }

    def get_queryset(self):
        return get_user_workspace(self.request.user).memberships.with_people()

    def perform_create(self, serializer):
        serializer.save(workspace=get_user_workspace(self.request.user))

    def perform_destroy(self, instance: WorkspaceMembership) -> None:
        instance.remove(by=self.request.user)

    @extend_schema(request=None, responses=MemberSerializer)
    @action(detail=True, methods=["post"])
    def deactivate(self, request, pk=None):
        """Sign the member out everywhere and block them until they are activated."""
        member = self.get_object()
        member.deactivate(by=request.user)
        return Response(self.get_serializer(member).data)

    @extend_schema(request=None, responses=MemberSerializer)
    @action(detail=True, methods=["post"])
    def activate(self, request, pk=None):
        member = self.get_object()
        member.activate(by=request.user)
        return Response(self.get_serializer(member).data)

    @extend_schema(responses=MemberHistorySerializer(many=True))
    @action(detail=True, pagination_class=HistoryPagination)
    def history(self, request, pk=None):
        """Sign-ins, password changes, and what others changed, newest first."""
        page = self.paginate_queryset(self.get_object().history())
        return self.get_paginated_response(MemberHistorySerializer(page, many=True).data)
