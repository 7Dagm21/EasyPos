"""Verify emailed codes are exposed in API responses only for local development."""

from django.test import override_settings

from tests.helpers import PASSWORD, AccountTestCase

CONSOLE = "django.core.mail.backends.console.EmailBackend"
SMTP_LIKE = "django.core.mail.backends.locmem.EmailBackend"


@override_settings(
    DEBUG=True,
    EMAIL_BACKEND=CONSOLE,
    OTP_SHOW_IN_RESPONSE=True,
    OTP_RESEND_COOLDOWN_SECONDS=0,
)
class DevOtpTests(AccountTestCase):
    """Cover the enabled path and each condition that must keep the code secret."""

    def codes(self) -> list[str | None]:
        """What starting an email change and asking for another code each reveal."""
        self.login("owner")
        change = {"email": "new@example.com", "current_password": PASSWORD}
        responses = [
            self.send("post", "email/", change, status=200),
            self.send("post", "email/resend/", status=200),
        ]
        return [response.data.get("dev_otp") for response in responses]

    def test_returns_a_working_code(self) -> None:
        first, second = self.codes()
        self.assertRegex(str(first), r"^\d{6}$")
        self.send("post", "email/confirm/", {"otp": second}, status=200)

    def test_hidden_when_setting_is_off(self) -> None:
        with override_settings(OTP_SHOW_IN_RESPONSE=False):
            self.assertEqual(self.codes(), [None, None])

    def test_hidden_when_debug_is_off(self) -> None:
        with override_settings(DEBUG=False):
            self.assertEqual(self.codes(), [None, None])

    def test_hidden_when_email_is_really_delivered(self) -> None:
        with override_settings(EMAIL_BACKEND=SMTP_LIKE):
            self.assertEqual(self.codes(), [None, None])
