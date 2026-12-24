"""Verify the OTP is exposed in API responses only for local development."""

from django.test import override_settings
from rest_framework.test import APITestCase

CONSOLE = "django.core.mail.backends.console.EmailBackend"
SMTP_LIKE = "django.core.mail.backends.locmem.EmailBackend"


@override_settings(
    ALLOWED_HOSTS=["testserver"],
    DEBUG=True,
    EMAIL_BACKEND=CONSOLE,
    OTP_SHOW_IN_RESPONSE=True,
    OTP_RESEND_COOLDOWN_SECONDS=0,
)
class DevOtpTests(APITestCase):
    """Cover the enabled path and each condition that must keep the code secret."""

    def register(self):
        response = self.client.post(
            "/api/auth/register/",
            {
                "full_name": "Dev User",
                "username": "dev_user",
                "email": "dev@example.com",
                "password": "StrongPassword!2026",
                "password_confirm": "StrongPassword!2026",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        return response

    def resend(self):
        response = self.client.post(
            "/api/auth/resend-otp/", {"email": "dev@example.com"}, format="json"
        )
        self.assertEqual(response.status_code, 200)
        return response

    def test_register_and_resend_return_a_working_code(self) -> None:
        self.assertRegex(self.register().data["dev_otp"], r"^\d{6}$")
        code = self.resend().data["dev_otp"]
        response = self.client.post(
            "/api/auth/verify-otp/", {"email": "dev@example.com", "otp": code}, format="json"
        )
        self.assertEqual(response.status_code, 204)

    def assert_code_hidden(self):
        self.assertNotIn("dev_otp", self.register().data)
        self.assertNotIn("dev_otp", self.resend().data)

    def test_hidden_when_setting_is_off(self) -> None:
        with override_settings(OTP_SHOW_IN_RESPONSE=False):
            self.assert_code_hidden()

    def test_hidden_when_debug_is_off(self) -> None:
        with override_settings(DEBUG=False):
            self.assert_code_hidden()

    def test_hidden_when_email_is_really_delivered(self) -> None:
        with override_settings(EMAIL_BACKEND=SMTP_LIKE):
            self.assert_code_hidden()
