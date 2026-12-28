"""Sign-up, email verification, sign-in, sessions, password reset, and request limits."""

import smtplib
from datetime import timedelta
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core import mail
from django.db import IntegrityError
from django.test import override_settings
from django.utils import timezone

from apps.accounts.models import EmailOTP, NewsletterSubscriber
from tests.helpers import NEW_PASSWORD, PASSWORD, AccountTestCase, last_code, search

User = get_user_model()

def wrong(code: str) -> str:
    return "000000" if code != "000000" else "111111"


SIGN_UP = {
    "full_name": "Hana Girma",
    "username": "hana",
    "email": "Hana@Example.com",
    "password": PASSWORD,
    "password_confirm": PASSWORD,
}


class SignUpTests(AccountTestCase):
    def test_new_owner_signs_up_and_is_signed_in(self) -> None:
        response = self.send("post", "register/", SIGN_UP, status=201)
        user = response.data["user"]
        self.assertEqual((user["email"], user["role"]), ("hana@example.com", "owner"))
        self.assertEqual(user["workspace"]["name"], "Hana Girma's Store")
        self.assertFalse(user["otp_enabled"])
        self.assertEqual(mail.outbox, [])  # Codes are optional.

        self.use_token(response.data["access"])
        self.send("get", "profile/", status=200)
        self.login("hana")

    def test_simultaneous_sign_up_reports_the_username(self) -> None:
        with patch.object(User.objects, "create_user", side_effect=IntegrityError):
            response = self.send("post", "register/", SIGN_UP, status=400)
        self.assertEqual(list(response.data), ["username"])

    def test_invalid_sign_ups_name_the_field(self) -> None:
        cases = [
            ("full_name", {"full_name": " "}),
            ("username", {"username": "OWNER"}),
            ("username", {"username": "hana@example.com"}),
            ("username", {"username": "0911223344"}),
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
        uid, token = search(r"uid=([^&\s]+)&token=(\S+)", mail.outbox[-1].body).groups()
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


class NewsletterTests(AccountTestCase):
    def subscribe(self, email: str, *, status: int = 204):
        return self.send("post", "newsletter/", {"email": email}, status=status)

    def test_anyone_can_subscribe_and_twice_is_the_same(self) -> None:
        self.subscribe("Hana@Example.com")
        self.subscribe("hana@example.com")
        self.assertEqual(
            list(NewsletterSubscriber.objects.values_list("email", flat=True)),
            ["hana@example.com"],
        )

    def test_the_address_must_be_an_email(self) -> None:
        self.assertIn("email", self.subscribe("hana", status=400).data)
        self.assertFalse(NewsletterSubscriber.objects.exists())

    def test_requests_are_limited(self) -> None:
        for number in range(10):
            self.subscribe(f"person{number}@example.com")
        self.subscribe("one.more@example.com", status=429)
        self.assertEqual(NewsletterSubscriber.objects.count(), 10)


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

    def test_wrong_codes_are_counted_and_lock_the_code(self) -> None:
        self.login("owner")
        self.start()
        code = last_code()
        for _ in range(4):
            self.send("post", "email/confirm/", {"otp": wrong(code)}, status=400)
        self.send("post", "email/confirm/", {"otp": wrong(code)}, status=429)
        self.send("post", "email/confirm/", {"otp": code}, status=429)

    def test_expired_code_can_be_replaced_after_the_cooldown(self) -> None:
        self.login("owner")
        with override_settings(OTP_RESEND_COOLDOWN_SECONDS=60):
            self.start()
            old_code = last_code()
            response = self.send("post", "email/resend/", status=429)
            self.assertLessEqual(int(response.data["retry_after"]), 60)
            past = timezone.now() - timedelta(minutes=10)
            EmailOTP.objects.update(created_at=past, expires_at=past)
            self.send("post", "email/confirm/", {"otp": old_code}, status=400)
            self.send("post", "email/resend/", status=200)
        self.send("post", "email/confirm/", {"otp": last_code()}, status=200)

    def test_failed_email_changes_nothing(self) -> None:
        self.login("owner")
        with patch("apps.accounts.models.send_mail", side_effect=smtplib.SMTPException):
            self.start(status=503)
        self.assertIsNone(self.send("get", "profile/", status=200).data["pending_email"])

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
