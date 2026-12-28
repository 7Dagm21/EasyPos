"""Phone numbers, optional sign-in codes, and choosing what to sign in with."""

import json
from datetime import timedelta
from unittest.mock import patch
from urllib.error import URLError

from django.test import override_settings
from django.utils import timezone

from apps.accounts.models import PhoneOTP, UserProfile, send_account_sms
from rest_framework_simplejwt.token_blacklist.models import OutstandingToken
from tests.helpers import NEW_PASSWORD, PASSWORD, AccountTestCase, search

PHONE = "+251911223344"


@override_settings(SMS_GATEWAY_URL="https://sms.example.com/send", SMS_GATEWAY_TOKEN="key")
class SignInOptionsTestCase(AccountTestCase):
    def setUp(self) -> None:
        super().setUp()
        self.sent: list[tuple[str, str]] = []
        patcher = patch(
            "apps.accounts.models.send_account_sms",
            side_effect=lambda to, body: self.sent.append((to, body)),
        )
        patcher.start()
        self.addCleanup(patcher.stop)

    def code(self) -> str:
        return search(r"\b(\d{6})\b", self.sent[-1][1]).group(1)

    def wrong_code(self) -> str:
        return "000000" if self.code() != "000000" else "111111"

    def set_phone(self, phone: str = "0911223344", *, status: int = 200, password=PASSWORD):
        return self.send(
            "post", "phone/", {"phone": phone, "current_password": password}, status=status
        )

    def enable_otp(self) -> None:
        self.login("owner")
        self.set_phone()
        self.send("post", "otp/", {"current_password": PASSWORD}, status=200)
        user = self.send("post", "otp/confirm/", {"otp": self.code()}, status=200).data
        self.assertTrue(user["otp_enabled"])
        self.client.credentials()

    def challenge(self) -> str:
        """Enter the password of an account that has codes turned on."""
        response = self.send(
            "post", "jwt/create/", {"username": "owner", "password": PASSWORD}, status=200
        )
        self.assertEqual(set(response.data), {"challenge", "phone_ending"})
        return response.data["challenge"]


class PhoneTests(SignInOptionsTestCase):
    def test_phone_needs_the_password_and_is_normalized(self) -> None:
        self.login("owner")
        response = self.set_phone(password="wrong", status=400)
        self.assertEqual(list(response.data), ["current_password"])
        for typed in ("0911 22-33-44", "251911223344", PHONE):
            self.assertEqual(self.set_phone(typed).data["phone"], PHONE)
        self.assertEqual(self.set_phone("0711223344").data["phone"], "+251711223344")
        for bad in ("123", "phone", "0911"):
            self.assertEqual(list(self.set_phone(bad, status=400).data), ["phone"])
        self.assertIsNone(self.set_phone("").data["phone"])

    def test_phone_belongs_to_one_account(self) -> None:
        other = self.add_user("other")
        UserProfile.objects.filter(user=other).update(phone=PHONE)
        self.login("owner")
        self.assertEqual(list(self.set_phone(status=400).data), ["phone"])


class LoginMethodTests(SignInOptionsTestCase):
    def sign_in(self, identifier: str, *, status: int) -> None:
        self.client.credentials()
        data = {"username": identifier, "password": PASSWORD}
        self.send("post", "jwt/create/", data, status=status)

    def test_email_always_works_and_other_methods_only_when_enabled(self) -> None:
        self.login("owner")
        self.set_phone()
        tokens = self.login("0911 223 344")
        methods = {"username": False, "email": False}
        user = self.send("patch", "login-methods/", methods, status=200).data
        self.assertEqual(
            user["login_methods"], {"username": False, "email": False, "phone": True}
        )
        self.sign_in("owner", status=401)
        self.sign_in("OWNER@example.com", status=200)
        self.sign_in(PHONE, status=200)

        self.use_token(tokens["access"])
        self.send("patch", "login-methods/", {"phone": False}, status=200)
        self.sign_in(PHONE, status=401)
        self.sign_in("owner@example.com", status=200)

    def test_one_usable_method_is_always_left(self) -> None:
        self.owner.email = ""
        self.owner.save()
        self.login("owner")
        off = {"username": False, "email": False}
        # The phone is turned on, but there is no number to sign in with.
        self.send("patch", "login-methods/", off, status=400)
        self.set_phone()
        self.send("patch", "login-methods/", off, status=200)
        self.assertEqual(list(self.set_phone("", status=400).data), ["phone"])
        self.send("patch", "login-methods/", {"phone": False}, status=400)


@override_settings(OTP_RESEND_COOLDOWN_SECONDS=0)
class SignInCodeTests(SignInOptionsTestCase):
    def test_enabling_needs_a_phone_a_password_and_the_code(self) -> None:
        self.login("owner")
        self.send("post", "otp/", {"current_password": PASSWORD}, status=400)
        self.set_phone()
        self.send("post", "otp/", {"current_password": "wrong"}, status=400)
        self.send("post", "otp/", {"current_password": PASSWORD}, status=200)
        self.assertEqual(self.sent[-1][0], PHONE)
        self.send("post", "otp/confirm/", {"otp": self.wrong_code()}, status=400)
        self.assertFalse(self.send("get", "profile/", status=200).data["otp_enabled"])
        self.login("owner")  # Still only the password.

    def test_password_alone_does_not_sign_in(self) -> None:
        self.enable_otp()
        tokens = OutstandingToken.objects.count()
        challenge = self.challenge()
        self.assertEqual(OutstandingToken.objects.count(), tokens)
        path = "login-otp/"
        self.send("post", path, {"challenge": challenge, "otp": self.wrong_code()}, status=400)
        self.send("post", path, {"challenge": "forged", "otp": self.code()}, status=401)
        code = self.code()
        session = self.send("post", path, {"challenge": challenge, "otp": code}, status=200).data
        self.use_token(session["access"])
        self.assertEqual(self.send("get", "profile/", status=200).data["username"], "owner")
        self.send("post", path, {"challenge": challenge, "otp": code}, status=400)

    def test_wrong_codes_lock_and_a_new_one_can_be_sent(self) -> None:
        self.enable_otp()
        challenge = self.challenge()
        for status in (400, 400, 400, 400, 429):
            data = {"challenge": challenge, "otp": self.wrong_code()}
            self.send("post", "login-otp/", data, status=status)
        self.send("post", "login-otp/", {"challenge": challenge, "otp": self.code()}, status=429)
        self.send("post", "login-otp/resend/", {"challenge": challenge}, status=200)
        self.send("post", "login-otp/", {"challenge": challenge, "otp": self.code()}, status=200)

    def test_challenge_ends_with_time_password_change_or_deactivation(self) -> None:
        self.enable_otp()
        challenge = self.challenge()
        data = {"challenge": challenge, "otp": self.code()}
        later = timezone.now() + timedelta(minutes=16)
        with patch("django.core.signing.time.time", return_value=later.timestamp()):
            self.send("post", "login-otp/", data, status=401)
        self.owner.is_active = False
        self.owner.save()
        self.send("post", "login-otp/", data, status=401)
        self.owner.is_active = True
        self.owner.set_password(NEW_PASSWORD)
        self.owner.save()
        self.send("post", "login-otp/", data, status=401)

    @override_settings(OTP_RESEND_COOLDOWN_SECONDS=60)
    def test_starting_again_keeps_the_code_just_sent(self) -> None:
        self.enable_otp()
        first = self.challenge()
        sent = len(self.sent)
        second = self.challenge()
        self.assertEqual(len(self.sent), sent)
        self.send("post", "login-otp/resend/", {"challenge": first}, status=429)
        self.send("post", "login-otp/", {"challenge": second, "otp": self.code()}, status=200)
        self.challenge()  # A used code doesn't delay the next sign-in.
        self.assertEqual(len(self.sent), sent + 1)

    def test_turning_off_needs_the_password(self) -> None:
        self.enable_otp()
        session = self.send(
            "post", "login-otp/", {"challenge": self.challenge(), "otp": self.code()}, status=200
        ).data
        self.use_token(session["access"])
        self.send("post", "otp/disable/", {"current_password": "wrong"}, status=400)
        self.send("post", "otp/disable/", {"current_password": PASSWORD}, status=200)
        self.login("owner")

    def test_owner_recovers_a_member_who_lost_their_phone(self) -> None:
        cashier = self.add_member("cashier", "cashier")
        UserProfile.objects.filter(user=cashier).update(phone=PHONE, otp_enabled=True)
        self.login("owner")
        member_id = cashier.workspace_memberships.get().pk
        path = f"workspace/members/{member_id}/"
        self.send("patch", path, {"full_name": "Abel"}, status=200)
        self.assertTrue(self.send("get", path, status=200).data["otp_enabled"])
        self.send("patch", path, {"phone": "0922334455"}, status=200)
        self.assertFalse(self.send("get", path, status=200).data["otp_enabled"])
        self.login("cashier")


class SmsGatewayTests(AccountTestCase):
    GATEWAY = {"SMS_GATEWAY_URL": "https://sms.example.com/send", "SMS_GATEWAY_TOKEN": "key"}

    def start(self, *, status: int):
        UserProfile.objects.filter(user=self.owner).update(phone=PHONE)
        self.login("owner")
        return self.send("post", "otp/", {"current_password": PASSWORD}, status=status)

    def test_message_is_posted_to_the_gateway(self) -> None:
        with override_settings(**self.GATEWAY):
            with patch("apps.accounts.models.urllib.request.urlopen") as urlopen:
                send_account_sms(PHONE, "Hello")
        request = urlopen.call_args.args[0]
        self.assertEqual(request.full_url, "https://sms.example.com/send")
        self.assertEqual(request.get_header("Authorization"), "Bearer key")
        self.assertEqual(json.loads(request.data), {"to": PHONE, "message": "Hello"})

    def test_failed_message_leaves_no_code_behind(self) -> None:
        with override_settings(**self.GATEWAY):
            with patch(
                "apps.accounts.models.urllib.request.urlopen", side_effect=URLError("down")
            ):
                self.start(status=503)
        self.assertFalse(PhoneOTP.objects.exists())

    def test_codes_cannot_be_turned_on_without_a_gateway(self) -> None:
        with override_settings(SMS_GATEWAY_URL="", DEBUG=False):
            self.assertFalse(self.login("owner")["user"]["otp_available"])
            self.start(status=400)

    def test_code_is_shown_only_in_local_development(self) -> None:
        local = {"SMS_GATEWAY_URL": "", "DEBUG": True, "OTP_SHOW_IN_RESPONSE": True}
        with patch("builtins.print"), override_settings(**local):
            self.assertRegex(self.start(status=200).data["dev_otp"], r"^\d{6}$")
        PhoneOTP.objects.all().delete()
        with override_settings(**{**local, "OTP_SHOW_IN_RESPONSE": False}):
            with patch("builtins.print"):
                self.assertEqual(self.start(status=200).data, {})
        PhoneOTP.objects.all().delete()
        with override_settings(**{**local, **self.GATEWAY}):
            with patch("apps.accounts.models.urllib.request.urlopen"):
                self.assertEqual(self.start(status=200).data, {})
