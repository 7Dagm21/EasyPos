"""Stores, members, roles, and the sample catalog command."""

from io import StringIO

from django.contrib.auth import get_user_model
from django.core.management import CommandError, call_command

from apps.accounts.models import Workspace, WorkspaceMembership
from apps.inventory.models import Product
from tests.helpers import PASSWORD, AccountTestCase

User = get_user_model()


def new_member(username: str, role: str, **changes) -> dict:
    return {
        "username": username,
        "email": f"{username}@example.com",
        "full_name": username.title(),
        "password": PASSWORD,
        "role": role,
        **changes,
    }


class StoreTests(AccountTestCase):
    def test_owner_edits_their_store(self) -> None:
        self.login("owner")
        self.assertEqual(self.send("get", "workspace/", status=200).data["name"], "Corner Shop")
        response = self.send("patch", "workspace/", {"name": "Main Branch"}, status=200)
        self.assertEqual(response.data["name"], "Main Branch")
        self.send("post", "workspace/", {"name": "Second"}, status=400)

    def test_person_without_a_store_can_create_one(self) -> None:
        self.add_user("solo")
        user = self.login("solo")["user"]
        self.assertIsNone(user["role"])
        self.assertIsNone(user["workspace"])
        self.send("get", "workspace/", status=404)
        self.assertEqual(self.client.get("/api/inventory/products/").status_code, 403)

        self.send("post", "workspace/", {"name": "Solo Shop"}, status=201)
        self.assertEqual(self.send("get", "profile/", status=200).data["role"], "owner")

    def test_sample_catalog_goes_to_the_named_store_only(self) -> None:
        call_command("seed_data", stdout=StringIO())
        self.assertFalse(Product.objects.exists())
        with self.assertRaises(CommandError):
            call_command("seed_data", username="nobody", stdout=StringIO())

        for _ in range(2):
            call_command("seed_data", username="owner", stdout=StringIO())
            self.assertEqual(Product.objects.filter(workspace=self.store).count(), 9)
        self.assertEqual(Product.objects.count(), 9)
        self.assertEqual(User.objects.count(), 1)  # No demo accounts.


class TeamTests(AccountTestCase):
    def member_id(self, user) -> int:
        return WorkspaceMembership.objects.get(user=user).pk

    def test_owner_adds_a_cashier_who_can_sign_in(self) -> None:
        self.login("owner")
        self.send("post", "workspace/members/", new_member("abel", "cashier"), status=201)
        user = self.login("abel")["user"]
        self.assertEqual(user["role"], "cashier")
        self.assertEqual(user["workspace"]["id"], self.store.id)

    def test_invalid_members_name_the_field(self) -> None:
        self.login("owner")
        cases = [
            ("role", {"role": "owner"}),
            ("password", {"password": "1234"}),
            ("username", {"username": "Owner"}),
            ("email", {"email": "OWNER@example.com"}),
        ]
        for field, change in cases:
            with self.subTest(change):
                response = self.send(
                    "post",
                    "workspace/members/",
                    {**new_member("abel", "cashier"), **change},
                    status=400,
                )
                self.assertEqual(list(response.data), [field])

    def test_manager_manages_cashiers_only(self) -> None:
        manager = self.add_member("manager", "manager")
        second = self.add_member("second", "manager")
        cashier = self.add_member("cashier", "cashier")
        self.login("manager")
        self.send("patch", "workspace/", {"name": "Mine"}, status=403)
        self.send("post", "workspace/members/", new_member("m", "manager"), status=400)
        self.send("post", "workspace/members/", new_member("c", "cashier"), status=201)
        for user in (self.owner, manager, second):
            path = f"workspace/members/{self.member_id(user)}/"
            self.send("patch", path, {"role": "cashier"}, status=403)
            self.send("delete", path, status=403)
        path = f"workspace/members/{self.member_id(cashier)}/"
        self.send("patch", path, {"role": "manager"}, status=400)
        self.send("delete", path, status=204)
        self.assertEqual(self.client.get("/api/reconciliation/summary/").status_code, 200)

    def test_cashier_cannot_manage_anything(self) -> None:
        self.add_member("cashier", "cashier")
        self.login("cashier")
        self.send("get", "workspace/members/", status=403)
        self.send("post", "workspace/members/", new_member("c", "cashier"), status=403)
        self.send("patch", "workspace/", {"name": "Mine"}, status=403)
        self.assertEqual(self.client.get("/api/inventory/products/").status_code, 200)
        response = self.client.post("/api/inventory/products/", {}, format="json")
        self.assertEqual(response.status_code, 403)
        self.assertEqual(self.client.get("/api/reconciliation/summary/").status_code, 403)

    def test_role_change_applies_to_the_open_session(self) -> None:
        cashier = self.add_member("cashier", "cashier")
        access = self.login("cashier")["access"]
        self.login("owner")
        path = f"workspace/members/{self.member_id(cashier)}/"
        self.send("patch", path, {"role": "manager"}, status=200)
        self.use_token(access)
        self.assertEqual(self.send("get", "profile/", status=200).data["role"], "manager")

    def test_removed_member_loses_access(self) -> None:
        cashier = self.add_member("cashier", "cashier")
        tokens = self.login("cashier")
        self.login("owner")
        self.send("delete", f"workspace/members/{self.member_id(cashier)}/", status=204)
        self.client.credentials()
        self.refresh(tokens["refresh"], status=401)
        self.use_token(tokens["access"])
        self.assertEqual(self.client.get("/api/inventory/products/").status_code, 403)

    def test_members_of_other_stores_are_hidden(self) -> None:
        other_owner = self.add_user("other")
        other = Workspace.objects.create_with_owner(other_owner, "Other Shop")
        stranger = self.add_member("stranger", "cashier", store=other)
        self.login("owner")
        members = self.send("get", "workspace/members/", status=200).data
        self.assertEqual([m["username"] for m in members], ["owner"])
        path = f"workspace/members/{self.member_id(stranger)}/"
        self.send("patch", path, {"role": "manager"}, status=404)
        self.send("delete", path, status=404)
        self.assertEqual(Workspace.objects.count(), 2)
