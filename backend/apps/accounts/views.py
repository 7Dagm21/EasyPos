"""ViewSets for sign-up and sign-in, the signed-in user's account, and their store."""

from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework_simplejwt.views import TokenObtainPairView

from apps.accounts.exceptions import EmailDeliveryError
from apps.accounts.models import EmailOTP, WorkspaceMembership
from apps.accounts.permissions import (
    CanManageMembers,
    IsWorkspaceOwnerOrReadOnly,
    get_user_workspace,
)
from apps.accounts.serializers import (
    EmailChangeSerializer,
    EmailConfirmSerializer,
    ForgotPasswordSerializer,
    LoginSerializer,
    LogoutSerializer,
    MemberCreateSerializer,
    MemberRoleSerializer,
    MemberSerializer,
    PasswordChangeSerializer,
    PasswordResetSerializer,
    ProfileUpdateSerializer,
    RegisterSerializer,
    ResendCodeSerializer,
    UserSerializer,
    VerifyAccountSerializer,
    WorkspaceSerializer,
)
from apps.accounts.throttles import (
    AccountThrottle,
    LoginThrottle,
    PasswordResetThrottle,
    PublicAuthThrottle,
    ThrottledMessageMixin,
)


class LoginView(ThrottledMessageMixin, TokenObtainPairView):
    """SimpleJWT's view with request limits. Its serializers are set in SIMPLE_JWT."""

    throttle_classes = [LoginThrottle, PublicAuthThrottle]


class ActionSerializerMixin:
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
        "verify_otp": VerifyAccountSerializer,
        "resend_otp": ResendCodeSerializer,
        "forgot_password": ForgotPasswordSerializer,
        "reset_password": PasswordResetSerializer,
        "logout": LogoutSerializer,
    }

    # LoginThrottle too: signing up again checks the password of an unverified account.
    @action(
        detail=False, methods=["post"], throttle_classes=[LoginThrottle, PublicAuthThrottle]
    )
    def register(self, request):
        user = self.save(request)
        try:
            code = EmailOTP.objects.issue(user, user.email)
            extra = {"email_sent": True, **code.dev_payload()}
        except EmailDeliveryError:
            # The account exists; the verification page can send another code.
            extra = {"email_sent": False}
        return Response({"email": user.email, **extra}, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=["post"], url_path="verify-otp")
    def verify_otp(self, request):
        self.save(request)
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=False, methods=["post"], url_path="resend-otp")
    def resend_otp(self, request):
        """Answers the same way for unknown and verified addresses."""
        code = self.save(request)
        return Response(code.dev_payload() if code else {})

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


class AccountViewSet(ThrottledMessageMixin, ActionSerializerMixin, viewsets.GenericViewSet):
    """The signed-in user's own name, email, and password."""

    serializer_class = UserSerializer
    serializer_classes = {
        "update_profile": ProfileUpdateSerializer,
        "email": EmailChangeSerializer,
        "confirm_email": EmailConfirmSerializer,
        "change_password": PasswordChangeSerializer,
    }

    def user_response(self) -> Response:
        return Response(UserSerializer(self.request.user).data)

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
        refresh = LoginSerializer.get_token(request.user)
        return Response({"access": str(refresh.access_token), "refresh": str(refresh)})


class WorkspaceViewSet(
    mixins.CreateModelMixin,
    mixins.RetrieveModelMixin,
    mixins.UpdateModelMixin,
    viewsets.GenericViewSet,
):
    """The user's own store. There is only one, so its URL has no id."""

    serializer_class = WorkspaceSerializer
    permission_classes = [IsAuthenticated, IsWorkspaceOwnerOrReadOnly]

    def get_object(self):
        membership = WorkspaceMembership.objects.for_user(self.request.user)
        if membership is None:
            raise NotFound("You don't belong to a store.")
        self.check_object_permissions(self.request, membership.workspace)
        return membership.workspace


class MemberViewSet(ActionSerializerMixin, viewsets.ModelViewSet):
    """The people in the user's store."""

    http_method_names = ["get", "post", "patch", "delete", "head", "options"]
    permission_classes = [IsAuthenticated, CanManageMembers]
    serializer_class = MemberSerializer
    serializer_classes = {
        "create": MemberCreateSerializer,
        "partial_update": MemberRoleSerializer,
    }

    def get_queryset(self):
        return WorkspaceMembership.objects.select_related("user__profile").filter(
            workspace=get_user_workspace(self.request.user)
        )

    def perform_create(self, serializer):
        serializer.save(workspace=get_user_workspace(self.request.user))

    def perform_destroy(self, instance: WorkspaceMembership) -> None:
        instance.remove()
