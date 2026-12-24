"""Sign-up, email verification, sign-in, sessions, password reset, and request limits."""

import re
import smtplib
from datetime import timedelta
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core import mail
from django.db import IntegrityError
from django.test import override_settings
from django.utils import timezone

from apps.accounts.models import EmailOTP
from tests.helpers import NEW_PASSWORD, PASSWORD, AccountTestCase, last_code

User = get_user_model()

SIGN_UP = {
    "full_name": "Hana Girma",
    "username": "hana",
    "email": "Hana@Example.com",
    "password": PASSWORD,
    "password_confirm": PASSWORD,
}


class SignUpTests(AccountTestCase):
    def verify(self, code: str, *, status: int, email: str = "hana@example.com"):
        return self.send("post", "verify-otp/", {"email": email, "otp": code}, status=status)

    def test_new_owner_signs_up_verifies_and_signs_in(self) -> None:
        response = self.send("post", "register/", SIGN_UP, status=201)
        self.assertEqual(response.data, {"email": "hana@example.com", "email_sent": True})
        self.assertEqual(mail.outbox[-1].to, ["hana@example.com"])
        code = last_code()
        self.assertNotEqual(EmailOTP.objects.get().code_hash, code)

        blocked = self.send(
            "post", "jwt/create/", {"username": "hana", "password": PASSWORD}, status=401
        )
        self.assertEqual(blocked.data["code"], "email_not_verified")
        self.assertEqual(blocked.data["email"], "hana@example.com")
        self.assertNotIn("access", blocked.data)

        self.verify(code, status=204)
        user = self.login("hana")["user"]
        self.assertEqual(user["role"], "owner")
        self.assertEqual(user["full_name"], "Hana Girma")
        self.assertEqual(user["workspace"]["name"], "Hana Girma's Store")

        self.verify(code, status=400)  # Codes work once.

    def test_mistyped_email_is_corrected_by_signing_up_again(self) -> None:
        self.send("post", "register/", {**SIGN_UP, "email": "typo@example.com"}, status=201)
        old_code = last_code()
        stranger = {**SIGN_UP, "password": NEW_PASSWORD, "password_confirm": NEW_PASSWORD}
        response = self.send("post", "register/", stranger, status=400)
        self.assertEqual(list(response.data), ["username"])

        self.send("post", "register/", SIGN_UP, status=201)
        self.assertEqual(mail.outbox[-1].to, ["hana@example.com"])
        self.verify(old_code, status=400, email="typo@example.com")
        self.verify(last_code(), status=204)
        self.assertEqual(User.objects.filter(username="hana").count(), 1)

        # A verified account can't be changed this way, even with its password.
        again = {**SIGN_UP, "email": "other@example.com"}
        self.send("post", "register/", again, status=400)

    def test_simultaneous_sign_up_reports_the_username(self) -> None:
        with patch.object(User.objects, "create_user", side_effect=IntegrityError):
            response = self.send("post", "register/", SIGN_UP, status=400)
        self.assertEqual(list(response.data), ["username"])

    def test_invalid_sign_ups_name_the_field(self) -> None:
        cases = [
            ("full_name", {"full_name": " "}),
            ("username", {"username": "OWNER"}),
            ("username", {"username": "hana@example.com"}),
            ("email", {"email": "not-an-email"}),
            ("email", {"email": "OWNER@example.com"}),
            ("password", {"password": "12345678", "password_confirm": "12345678"}),
            ("password_confirm", {"password_confirm": "different"}),
        ]
        for field, change in cases:
            with self.subTest(change):
                response = self.send("post", "register/", {**SIGN_UP, **change}, status=400)
                self.assertEqual(list(response.data), [field])
        self.assertFalse(User.objects.filter(email__iexact=SIGN_UP["email"]).exists())

    def test_wrong_codes_are_counted_and_lock_the_code(self) -> None:
        self.send("post", "register/", SIGN_UP, status=201)
        code = last_code()
        wrong = "000000" if code != "000000" else "111111"
        for _ in range(4):
            self.verify(wrong, status=400)
        self.verify(wrong, status=429)
        self.verify(code, status=429)

    def test_expired_code_can_be_replaced_after_the_cooldown(self) -> None:
        self.send("post", "register/", SIGN_UP, status=201)
        old_code = last_code()
        resend = {"email": "hana@example.com"}
        response = self.send("post", "resend-otp/", resend, status=429)
        self.assertLessEqual(int(response.data["retry_after"]), 60)

        past = timezone.now() - timedelta(minutes=10)
        EmailOTP.objects.update(created_at=past, expires_at=past)
        self.verify(old_code, status=400)
        self.send("post", "resend-otp/", resend, status=200)
        self.verify(last_code(), status=204)

    def test_verification_does_not_reveal_accounts(self) -> None:
        unknown, known = "nobody@example.com", self.owner.email
        answers = [self.verify("123456", status=400, email=e).data for e in (unknown, known)]
        self.assertEqual(*answers)
        answers = [
            self.send("post", "resend-otp/", {"email": e}, status=200).data
            for e in (unknown, known)
        ]
        self.assertEqual(*answers)
        self.assertEqual(mail.outbox, [])

    def test_account_survives_a_failed_email(self) -> None:
        with patch("apps.accounts.models.send_mail", side_effect=smtplib.SMTPException):
            response = self.send("post", "register/", SIGN_UP, status=201)
            self.assertFalse(response.data["email_sent"])
            self.send("post", "resend-otp/", {"email": SIGN_UP["email"]}, status=503)
        # The failed codes were rolled back, so there is no cooldown to wait for.
        self.send("post", "resend-otp/", {"email": SIGN_UP["email"]}, status=200)
        self.verify(last_code(), status=204)


class SessionTests(AccountTestCase):
    def test_sign_in_with_username_or_email_in_any_case(self) -> None:
        for identifier in ("owner", "OWNER", "owner@example.com", " Owner@Example.com "):
            with self.subTest(identifier):
                self.assertEqual(self.login(identifier)["user"]["username"], "owner")

    def test_wrong_password_and_unknown_user_get_the_same_answer(self) -> None:
        answers = [
            self.send("post", "jwt/create/", {"username": u, "password": "x"}, status=401).data
            for u in ("owner", "nobody")
        ]
        self.assertEqual(*answers)

    def test_sign_out_ends_only_that_session(self) -> None:
        first, second = self.login("owner"), self.login("owner")
        self.client.credentials()  # Works after the access token has expired.
        self.send("post", "logout/", {"refresh": first["refresh"]}, status=204)
        self.refresh(first["refresh"], status=401)
        self.refresh(second["refresh"], status=200)
        self.send("post", "logout/", {"refresh": first["refresh"]}, status=204)
        self.send("post", "logout/", {"refresh": "not-a-token"}, status=204)

    def test_deactivated_user_cannot_refresh(self) -> None:
        tokens = self.login("owner")
        User.objects.filter(pk=self.owner.pk).update(is_active=False)
        self.send("get", "profile/", status=401)
        self.refresh(tokens["refresh"], status=401)

    def test_changing_the_password_ends_other_sessions(self) -> None:
        other = self.login("owner")
        self.login("owner")
        change = {
            "current_password": PASSWORD,
            "new_password": NEW_PASSWORD,
            "new_password_confirm": NEW_PASSWORD,
        }
        for field, value in (
            ("current_password", "wrong"),
            ("new_password_confirm", "different"),
        ):
            response = self.send(
                "post", "change-password/", {**change, field: value}, status=400
            )
            self.assertEqual(list(response.data), [field])

        tokens = self.send("post", "change-password/", change, status=200).data
        self.use_token(tokens["access"])
        self.send("get", "profile/", status=200)
        self.refresh(tokens["refresh"], status=200)

        self.client.credentials()
        self.refresh(other["refresh"], status=401)
        self.use_token(other["access"])
        self.send("get", "profile/", status=401)
        self.login("owner", NEW_PASSWORD)


class PasswordResetTests(AccountTestCase):
    def request_link(self) -> dict:
        self.send("post", "forgot-password/", {"email": "Owner@example.com"}, status=204)
        uid, token = re.search(r"uid=([^&\s]+)&token=(\S+)", mail.outbox[-1].body).groups()
        return {
            "uid": uid,
            "token": token,
            "new_password": NEW_PASSWORD,
            "new_password_confirm": NEW_PASSWORD,
        }

    def test_reset_works_once_and_ends_sessions(self) -> None:
        old = self.login("owner")
        self.client.credentials()
        data = self.request_link()
        weak = {"new_password": "12345678", "new_password_confirm": "12345678"}
        response = self.send("post", "reset-password/", {**data, **weak}, status=400)
        self.assertEqual(list(response.data), ["new_password"])
        self.send("post", "reset-password/", {**data, "token": "bad"}, status=400)
        self.send("post", "reset-password/", {**data, "uid": "!!"}, status=400)

        self.send("post", "reset-password/", data, status=204)
        self.send("post", "reset-password/", data, status=400)
        self.refresh(old["refresh"], status=401)
        self.login("owner", NEW_PASSWORD)

    def test_unknown_email_gets_the_same_answer_and_no_email(self) -> None:
        self.send("post", "forgot-password/", {"email": "nobody@example.com"}, status=204)
        self.assertEqual(mail.outbox, [])


class RequestLimitTests(AccountTestCase):
    def sign_in(self, username: str, *, status: int, **extra) -> None:
        response = self.client.post(
            "/api/auth/jwt/create/",
            {"username": username, "password": "wrong"},
            format="json",
            **extra,
        )
        self.assertEqual(response.status_code, status)

    def test_password_guessing_is_limited_per_account(self) -> None:
        for _ in range(10):
            self.sign_in("owner", status=401)
        self.sign_in("OWNER", status=429)
        self.sign_in("someone-else", status=401)
        self.sign_in("owner", status=401, REMOTE_ADDR="10.0.0.9")

    def test_forged_proxy_header_does_not_reset_the_limit(self) -> None:
        # Nginx appends the real address, so only the last one can be trusted.
        for n in range(10):
            self.sign_in("owner", status=401, HTTP_X_FORWARDED_FOR=f"1.1.1.{n}, 10.0.0.9")
        self.sign_in("owner", status=429, HTTP_X_FORWARDED_FOR="2.2.2.2, 10.0.0.9")

    def test_reset_emails_are_limited(self) -> None:
        for _ in range(5):
            self.send("post", "forgot-password/", {"email": self.owner.email}, status=204)
        response = self.send(
            "post", "forgot-password/", {"email": self.owner.email}, status=429
        )
        self.assertRegex(response.data["detail"], r"^Too many attempts\. Try again in \d+ minutes\.$")
        self.assertGreater(int(response["Retry-After"]), 60)
        self.assertEqual(len(mail.outbox), 5)


@override_settings(OTP_RESEND_COOLDOWN_SECONDS=0)
class EmailChangeTests(AccountTestCase):
    NEW = "new@example.com"

    def start(self, email: str = NEW, *, password: str = PASSWORD, status: int = 200):
        return self.send(
            "post", "email/", {"email": email, "current_password": password}, status=status
        )

    def test_email_changes_only_after_the_code(self) -> None:
        self.login("owner")
        user = self.start("New@Example.com").data["user"]
        self.assertEqual((user["email"], user["pending_email"]), ("owner@example.com", self.NEW))
        self.assertTrue(user["is_email_verified"])
        self.assertEqual(mail.outbox[-1].to, [self.NEW])
        code = last_code()

        # Signing in still works, so a typo in the address can't lock anyone out.
        self.login("owner@example.com")
        user = self.send("post", "email/confirm/", {"otp": code}, status=200).data
        self.assertEqual((user["email"], user["pending_email"]), (self.NEW, None))
        self.login(self.NEW)

    def test_requires_password_and_a_free_address(self) -> None:
        self.add_user("other")
        self.login("owner")
        response = self.start(password="wrong", status=400)
        self.assertEqual(list(response.data), ["current_password"])
        response = self.start("OTHER@example.com", status=400)
        self.assertEqual(list(response.data), ["email"])

    def test_resend_and_cancel(self) -> None:
        self.login("owner")
        self.send("post", "email/resend/", status=400)
        self.start()
        first = last_code()
        self.send("post", "email/resend/", status=200)
        second = last_code()
        if first != second:
            self.send("post", "email/confirm/", {"otp": first}, status=400)
        user = self.send("delete", "email/", status=200).data
        self.assertIsNone(user["pending_email"])
        self.send("post", "email/confirm/", {"otp": second}, status=400)

    def test_address_taken_while_waiting(self) -> None:
        self.login("owner")
        self.start("other@example.com")
        self.add_user("other")
        self.send("post", "email/confirm/", {"otp": last_code()}, status=400)
        self.owner.refresh_from_db()
        self.assertEqual(self.owner.email, "owner@example.com")

    def test_cashier_keeps_their_role_and_store(self) -> None:
        cashier = self.add_member("cashier", "cashier")
        self.login("cashier")
        self.start()
        user = self.send("post", "email/confirm/", {"otp": last_code()}, status=200).data
        self.assertEqual(user["role"], "cashier")
        self.assertEqual(user["workspace"]["id"], self.store.id)
        self.assertEqual(cashier.workspace_memberships.count(), 1)

    def test_profile_accepts_only_the_name(self) -> None:
        self.login("owner")
        change = {"full_name": "New Name", "email": self.NEW, "role": "cashier"}
        user = self.send("patch", "profile/", change, status=200).data
        self.assertEqual(user["full_name"], "New Name")
        self.assertEqual((user["email"], user["role"]), ("owner@example.com", "owner"))
        self.send("patch", "profile/", {"full_name": " "}, status=400)
