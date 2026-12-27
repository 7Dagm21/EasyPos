"""Stores, members, roles, and the sample catalog command."""

from datetime import timedelta
from io import StringIO

from django.contrib.auth import get_user_model
from django.core import mail
from django.core.management import CommandError, call_command
from django.utils import timezone

from apps.accounts.management.commands.seed_data import SEED_PRODUCTS
from apps.accounts.models import Workspace, WorkspaceMembership
from apps.inventory.models import Product
from apps.sales.models import Sale
from tests.helpers import NEW_PASSWORD, PASSWORD, AccountTestCase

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
        self.assertEqual(self.send("get", f"workspaces/{self.store.id}/", status=200).data["name"], "Corner Shop")
        response = self.send("patch", f"workspaces/{self.store.id}/", {"name": "Main Branch"}, status=200)
        self.assertEqual(response.data["name"], "Main Branch")

    def test_person_without_a_store_can_create_one(self) -> None:
        self.add_user("solo")
        user = self.login("solo")["user"]
        self.assertIsNone(user["role"])
        self.assertIsNone(user["workspace"])
        self.assertEqual(self.send("get", "workspaces/", status=200).data, [])
        self.assertEqual(self.client.get("/api/inventory/products/").status_code, 403)

        self.send("post", "workspaces/", {"name": "Solo Shop"}, status=201)
        self.assertEqual(self.send("get", "profile/", status=200).data["role"], "owner")

    def test_sample_catalog_goes_to_the_named_store_only(self) -> None:
        call_command("seed_data", stdout=StringIO())
        self.assertFalse(Product.objects.exists())
        with self.assertRaises(CommandError):
            call_command("seed_data", username="nobody", stdout=StringIO())

        for _ in range(2):
            call_command("seed_data", username="owner", stdout=StringIO())
            self.assertEqual(Product.objects.filter(workspace=self.store).count(), len(SEED_PRODUCTS))
        self.assertEqual(Product.objects.count(), len(SEED_PRODUCTS))
        self.assertEqual(User.objects.count(), 1)  # No demo accounts.


class SeveralStoresTests(AccountTestCase):
    """People who belong to more than one store."""

    def setUp(self) -> None:
        super().setUp()
        self.manager = self.add_member("manager", "manager")

    def open_new_store(self, name: str = "Branch") -> int:
        return self.send("post", "workspaces/", {"name": name}, status=201).data["id"]

    def products(self) -> list[str]:
        data = self.client.get("/api/inventory/products/").data
        return [item["name"] for item in (data["results"] if "results" in data else data)]

    def test_manager_creates_a_store_and_adds_members(self) -> None:
        call_command("seed_data", username="owner", stdout=StringIO())
        self.login("manager")
        self.assertEqual(len(self.products()), len(SEED_PRODUCTS))
        new = self.open_new_store()
        user = self.send("get", "profile/", status=200).data
        self.assertEqual((user["role"], user["workspace"]["id"]), ("owner", new))
        self.assertEqual(self.products(), [])  # Nothing leaks between stores.
        for role in ("manager", "cashier"):
            self.send("post", "workspace/members/", new_member(f"new-{role}", role), status=201)
        members = self.send("get", "workspace/members/", status=200).data
        self.assertEqual(len(members), 3)

        user = self.send("post", f"workspaces/{self.store.id}/open/", status=200).data
        self.assertEqual((user["role"], user["workspace"]["id"]), ("manager", self.store.id))
        self.assertEqual(len(self.products()), len(SEED_PRODUCTS))
        stores = self.send("get", "workspaces/", status=200).data
        self.assertEqual(
            [(s["name"], s["role"], s["is_open"]) for s in stores],
            [("Corner Shop", "manager", True), ("Branch", "owner", False)],
        )
        self.assertEqual(self.login("new-cashier")["user"]["workspace"]["id"], new)

    def test_owner_has_several_stores_with_different_names(self) -> None:
        self.login("owner")
        self.open_new_store()
        response = self.send("post", "workspaces/", {"name": "BRANCH"}, status=400)
        self.assertEqual(list(response.data), ["name"])

    def test_details_and_members_of_a_store_that_is_not_open(self) -> None:
        self.add_member("cashier", "cashier")
        self.login("manager")
        response = self.send("post", "workspaces/", {"name": "Branch"}, status=201)
        self.assertEqual((response.data["is_open"], response.data["member_count"]), (True, 1))

        path = f"workspaces/{self.store.id}/"
        store = self.send("get", path, status=200).data
        self.assertEqual(
            (store["name"], store["role"], store["is_open"], store["member_count"]),
            ("Corner Shop", "manager", False, 3),
        )
        members = self.send("get", f"{path}members/", status=200).data
        self.assertEqual({m["username"] for m in members}, {"owner", "manager", "cashier"})
        # Owning the open store gives no extra rights in this one.
        self.send("patch", path, {"name": "Mine"}, status=403)

    def test_owner_edits_a_store_that_is_not_open(self) -> None:
        self.login("owner")
        self.open_new_store()
        path = f"workspaces/{self.store.id}/"
        self.send("patch", path, {"name": "branch"}, status=400)
        self.send("patch", path, {"name": "corner shop", "description": "By the bank"}, status=200)
        self.store.refresh_from_db()
        self.assertEqual(
            (self.store.name, self.store.description), ("corner shop", "By the bank")
        )

    def test_owner_sets_the_stores_contact_details(self) -> None:
        self.login("owner")
        path = f"workspaces/{self.store.id}/"
        contact = {"phone": "0911 22 33 44", "email": "shop@example.com", "address": "Bole Road"}
        saved = self.send("patch", path, contact, status=200).data
        self.assertEqual(
            (saved["phone"], saved["email"], saved["address"]),
            ("+251911223344", "shop@example.com", "Bole Road"),
        )
        for wrong in ({"phone": "call me"}, {"email": "shop"}):
            self.send("patch", path, wrong, status=400)
        cleared = self.send("patch", path, {"phone": "", "email": "", "address": ""}, status=200)
        self.assertEqual(cleared.data["phone"], "")
        self.assertEqual(cleared.data["name"], "Corner Shop")

    def test_cashier_cannot_see_members(self) -> None:
        self.add_member("cashier", "cashier")
        self.login("cashier")
        self.send("get", f"workspaces/{self.store.id}/", status=200)
        self.send("get", f"workspaces/{self.store.id}/members/", status=403)

    def test_cashier_cannot_create_or_open_other_stores(self) -> None:
        self.add_member("cashier", "cashier")
        other = Workspace.objects.create_with_owner(self.add_user("other"), "Other Shop")
        self.login("cashier")
        self.send("post", "workspaces/", {"name": "Mine"}, status=403)
        self.send("post", f"workspaces/{other.id}/open/", status=404)
        self.send("get", f"workspaces/{other.id}/", status=404)
        self.send("get", f"workspaces/{other.id}/members/", status=404)

    def test_one_store_has_no_power_over_the_other(self) -> None:
        self.login("manager")
        new = self.open_new_store()
        member = WorkspaceMembership.objects.get(user=self.manager, workspace=self.store)
        path = f"workspace/members/{member.pk}/"

        self.login("owner")
        self.assertTrue(self.send("get", path, status=200).data["is_shared"])
        self.send("patch", path, {"email": "owner2@example.com"}, status=403)
        self.send("patch", path, {"role": "cashier"}, status=200)
        self.assertFalse(self.send("post", f"{path}deactivate/", status=200).data["is_active"])

        # Locked out of the first store only.
        user = self.login("manager")["user"]
        self.assertEqual(user["workspace"]["id"], new)
        self.assertEqual(len(self.send("get", "workspaces/", status=200).data), 1)
        self.send("post", f"workspaces/{self.store.id}/open/", status=404)

        self.login("owner")
        self.send("delete", path, status=204)
        self.assertEqual(self.login("manager")["user"]["workspace"]["id"], new)


class OverviewTests(AccountTestCase):
    def add_sale(self, store: Workspace, total: str, days_ago: int = 0) -> None:
        sale = Sale.objects.create(
            workspace=store,
            receipt_number=f"R-{Sale.objects.count()}",
            cashier=store.owner,
            total=total,
        )
        Sale.objects.filter(pk=sale.pk).update(
            created_at=timezone.now() - timedelta(days=days_ago)
        )

    def overview(self, days: int = 1) -> dict:
        return self.send("get", f"workspaces/overview/?days={days}", status=200).data

    def test_totals_cover_every_store_the_user_runs(self) -> None:
        branch = Workspace.objects.create_with_owner(self.owner, "Branch")
        self.add_member("cashier", "cashier")
        inactive = self.add_member("inactive", "cashier")
        inactive.workspace_memberships.get().deactivate(by=self.owner)
        for total, days_ago in (("100.50", 0), ("50.00", 0), ("30.00", 6), ("7.00", 7)):
            self.add_sale(self.store, total, days_ago)
        self.add_sale(branch, "900.00")
        # Neither of these is the owner's to see.
        other = Workspace.objects.create_with_owner(self.add_user("other"), "Other Shop")
        WorkspaceMembership.objects.create(workspace=other, user=self.owner, role="cashier")
        self.add_sale(other, "5000.00")

        self.login("owner")
        today = self.overview()
        self.assertEqual(
            (today["workspace_count"], today["member_count"], today["active_member_count"]),
            (2, 3, 2),
        )
        self.assertEqual((today["sales_count"], today["revenue"]), (3, 1050.5))
        self.assertEqual(
            [(s["name"], s["member_count"], s["sales_count"], s["revenue"]) for s in today["stores"]],
            [("Branch", 1, 1, 900.0), ("Corner Shop", 3, 2, 150.5)],
        )
        # The chart always has a week or more, across the same stores.
        chart = [day["revenue"] for day in today["daily_sales"]]
        self.assertEqual(chart, [30.0, 0, 0, 0, 0, 0, 1050.5])
        self.assertEqual(len(self.overview(30)["daily_sales"]), 30)
        self.assertEqual(self.overview(7)["revenue"], 1080.5)
        self.assertEqual(self.overview(30)["revenue"], 1087.5)
        self.send("get", "workspaces/overview/?days=5", status=400)

    def test_cashier_sees_no_totals(self) -> None:
        self.add_member("cashier", "cashier")
        self.add_sale(self.store, "100.00")
        self.login("cashier")
        data = self.overview()
        self.assertEqual((data["workspace_count"], data["revenue"], data["stores"]), (0, 0.0, []))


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
        self.send("patch", f"workspaces/{self.store.id}/", {"name": "Mine"}, status=403)
        self.send("post", "workspace/members/", new_member("m", "manager"), status=400)
        self.send("post", "workspace/members/", new_member("c", "cashier"), status=201)
        for user in (self.owner, manager, second):
            path = f"workspace/members/{self.member_id(user)}/"
            self.send("patch", path, {"role": "cashier"}, status=403)
            self.send("delete", path, status=403)
            self.send("post", f"{path}deactivate/", status=403)
            self.send("post", f"{path}activate/", status=403)
            # Seeing them is fine; only changing them is not.
            response = self.send("get", path, status=200)
            self.assertEqual(response.data["username"], user.username)
        path = f"workspace/members/{self.member_id(cashier)}/"
        self.send("patch", path, {"role": "manager"}, status=400)
        self.send("post", f"{path}deactivate/", status=200)
        self.send("post", f"{path}activate/", status=200)
        self.send("delete", path, status=204)
        self.assertEqual(self.client.get("/api/reconciliation/summary/").status_code, 200)

    def test_cashier_cannot_manage_anything(self) -> None:
        self.add_member("cashier", "cashier")
        self.login("cashier")
        self.send("get", "workspace/members/", status=403)
        self.send("get", f"workspace/members/{self.member_id(self.owner)}/", status=403)
        self.send("post", "workspace/members/", new_member("c", "cashier"), status=403)
        self.send("post", f"workspace/members/{self.member_id(self.owner)}/deactivate/", status=403)
        self.send("patch", f"workspaces/{self.store.id}/", {"name": "Mine"}, status=403)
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

    def test_deactivated_member_is_locked_out_until_activated(self) -> None:
        cashier = self.add_member("cashier", "cashier")
        tokens = self.login("cashier")
        self.login("owner")
        path = f"workspace/members/{self.member_id(cashier)}/"
        self.assertFalse(self.send("post", f"{path}deactivate/", status=200).data["is_active"])

        self.use_token(tokens["access"])
        self.assertEqual(self.client.get("/api/inventory/products/").status_code, 401)
        self.client.credentials()
        self.refresh(tokens["refresh"], status=401)
        credentials = {"username": "cashier@example.com", "password": PASSWORD}
        response = self.send("post", "jwt/create/", credentials, status=401)
        self.assertIn("deactivated", response.data["detail"])
        # Without the right password, a deactivated account looks like any other.
        response = self.send(
            "post", "jwt/create/", {**credentials, "password": "wrong"}, status=401
        )
        self.assertEqual(response.data["detail"], "Wrong sign-in details or password.")
        self.send("post", "forgot-password/", {"email": cashier.email}, status=204)
        self.assertEqual(mail.outbox, [])

        self.login("owner")
        self.assertTrue(self.send("post", f"{path}activate/", status=200).data["is_active"])
        self.assertEqual(self.login("cashier")["user"]["role"], "cashier")
        self.client.credentials()
        self.refresh(tokens["refresh"], status=401)  # Old sessions stay closed.

    def test_removing_a_deactivated_member_frees_their_account(self) -> None:
        cashier = self.add_member("cashier", "cashier")
        self.login("owner")
        path = f"workspace/members/{self.member_id(cashier)}/"
        self.send("post", f"{path}deactivate/", status=200)
        self.send("delete", path, status=204)
        self.assertIsNone(self.login("cashier")["user"]["role"])

    def test_owner_updates_a_members_account(self) -> None:
        cashier = self.add_member("cashier", "cashier")
        self.add_user("other")
        self.login("owner")
        path = f"workspace/members/{self.member_id(cashier)}/"
        details = {"full_name": "Abel T", "email": "Abel@Example.com", "phone": "0911 22 33 44"}
        member = self.send("patch", path, details, status=200).data
        self.assertEqual(member["full_name"], "Abel T")
        self.assertEqual((member["email"], member["phone"]), ("abel@example.com", "+251911223344"))
        self.assertEqual(member["role"], "cashier")
        self.send("patch", path, details, status=200)  # Their own values aren't "taken".
        for field, value in (("email", "other@example.com"), ("phone", "12")):
            response = self.send("patch", path, {field: value}, status=400)
            self.assertEqual(list(response.data), [field])
        self.login("0911223344")
        self.login("owner")
        self.assertEqual(
            self.history(cashier),
            [("Signed in", "cashier"), ("Changed their name, email, phone number", "owner")],
        )

    def test_member_can_be_added_with_a_phone(self) -> None:
        self.login("owner")
        member = new_member("abel", "cashier", phone="0911223344")
        self.send("post", "workspace/members/", member, status=201)
        again = new_member("sara", "cashier", phone="+251911223344")
        response = self.send("post", "workspace/members/", again, status=400)
        self.assertEqual(list(response.data), ["phone"])
        self.login("+251 911 223 344")

    def history(self, user, page: int = 1) -> list[tuple[str, str]]:
        path = f"workspace/members/{self.member_id(user)}/history/?page={page}"
        results = self.send("get", path, status=200).data["results"]
        return [(entry["message"], entry["actor"]["username"]) for entry in results]

    def test_history_records_who_did_what(self) -> None:
        self.login("owner")
        self.send("post", "workspace/members/", new_member("abel", "cashier"), status=201)
        abel = User.objects.get(username="abel")
        path = f"workspace/members/{self.member_id(abel)}/"
        self.login("abel")
        passwords = {
            "current_password": PASSWORD,
            "new_password": NEW_PASSWORD,
            "new_password_confirm": NEW_PASSWORD,
        }
        self.send("post", "change-password/", passwords, status=200)
        self.login("owner")
        for role in ("manager", "manager"):  # Saving the same role again adds nothing.
            self.send("patch", path, {"role": role}, status=200)
        for step in ("deactivate", "deactivate", "activate"):
            self.send("post", f"{path}{step}/", status=200)
        self.assertEqual(
            self.history(abel),
            [
                ("Activated", "owner"),
                ("Deactivated", "owner"),
                ("Role changed from cashier to manager", "owner"),
                ("Changed their password", "abel"),
                ("Signed in", "abel"),
                ("Added as cashier", "owner"),
            ],
        )

    def test_history_is_split_into_pages(self) -> None:
        cashier = self.add_member("cashier", "cashier")
        member = WorkspaceMembership.objects.get(user=cashier)
        for number in range(12):
            member.record(cashier, f"Event {number}")
        self.login("owner")
        self.assertEqual(len(self.history(cashier)), 10)
        self.assertEqual(
            self.history(cashier, page=2), [("Event 1", "cashier"), ("Event 0", "cashier")]
        )

    def test_history_is_only_for_those_who_manage_the_member(self) -> None:
        manager = self.add_member("manager", "manager")
        second = self.add_member("second", "manager")
        cashier = self.add_member("cashier", "cashier")
        other_owner = self.add_user("other")
        Workspace.objects.create_with_owner(other_owner, "Other Shop")
        paths = {
            user: f"workspace/members/{self.member_id(user)}/history/"
            for user in (self.owner, manager, second, cashier, other_owner)
        }
        self.login("manager")
        self.send("get", paths[manager], status=200)
        self.send("get", paths[cashier], status=200)
        self.send("get", paths[second], status=403)
        self.send("get", paths[self.owner], status=403)
        self.send("get", paths[other_owner], status=404)
        self.login("cashier")
        self.send("get", paths[cashier], status=403)  # Cashiers can't open the team at all.
        self.login("owner")
        self.send("get", paths[second], status=200)
        self.send("get", paths[self.owner], status=200)

    def test_last_sign_in_is_recorded(self) -> None:
        cashier = self.add_member("cashier", "cashier")
        path = f"workspace/members/{self.member_id(cashier)}/"
        self.login("owner")
        self.assertIsNone(self.send("get", path, status=200).data["last_login"])
        self.login("cashier")
        self.login("owner")
        self.assertIsNotNone(self.send("get", path, status=200).data["last_login"])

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
        self.send("get", path, status=404)
        self.send("post", f"{path}deactivate/", status=404)
        stranger.refresh_from_db()
        self.assertTrue(stranger.is_active)
        self.assertEqual(Workspace.objects.count(), 2)
