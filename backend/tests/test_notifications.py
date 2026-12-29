"""Tests for EasyPOS in-app notifications: model publishing and API contracts."""

from unittest.mock import patch

from decimal import Decimal

from django.db import IntegrityError, transaction

from apps.accounts.models import Workspace, WorkspaceMembership
from apps.inventory.models import Category, Product, StockMovement
from apps.notifications.models import Notification, NotificationRecipient
from apps.reconciliation.models import CashierShift
from apps.sales.models import Sale
from tests.helpers import AccountTestCase

URL = "/api/notifications/"


class NotificationModelTests(AccountTestCase):
    def setUp(self) -> None:
        super().setUp()
        self.manager = self.add_member("manager", WorkspaceMembership.ROLE_MANAGER)
        self.cashier = self.add_member("cashier", WorkspaceMembership.ROLE_CASHIER)
        self.inactive_manager = self.add_member("inactive_mgr", WorkspaceMembership.ROLE_MANAGER)
        WorkspaceMembership.objects.filter(
            workspace=self.store, user=self.inactive_manager
        ).update(is_active=False)

        self.other_owner = self.add_user("other_owner")
        self.other_store = Workspace.objects.create_with_owner(self.other_owner, "Other Shop")

    def test_publish_creates_recipients_for_active_owners_and_managers_only(self) -> None:
        notification = Notification.objects.publish(
            self.store,
            Notification.KIND_LOW_STOCK,
            "low_stock:1",
            "Low stock: Coffee",
            "Coffee dropped to 3 units.",
        )
        self.assertIsNotNone(notification)
        recipient_user_ids = set(
            NotificationRecipient.objects.filter(notification=notification).values_list(
                "user_id", flat=True
            )
        )
        self.assertEqual(recipient_user_ids, {self.owner.id, self.manager.id})

    def test_duplicate_publish_returns_existing_notification_without_duplicate_recipients(
        self,
    ) -> None:
        first = Notification.objects.publish(
            self.store,
            Notification.KIND_LOW_STOCK,
            "low_stock:dup",
            "First title",
            "First message",
        )
        second = Notification.objects.publish(
            self.store,
            Notification.KIND_LOW_STOCK,
            "low_stock:dup",
            "Second title",
            "Second message",
        )
        self.assertEqual(first.pk, second.pk)
        self.assertEqual(Notification.objects.count(), 1)
        self.assertEqual(NotificationRecipient.objects.count(), 2)
        self.assertEqual(second.title, "First title")

    def test_long_title_is_truncated_to_200_characters(self) -> None:
        long_title = "A" * 260
        notification = Notification.objects.publish(
            self.store,
            Notification.KIND_LOW_STOCK,
            "low_stock:long-title",
            long_title,
            "Details",
        )
        self.assertIsNotNone(notification)
        self.assertEqual(len(notification.title), Notification.MAX_TITLE_LENGTH)

    def test_failed_recipient_creation_rolls_back_partial_notification(self) -> None:
        with (
            patch.object(
                NotificationRecipient.objects,
                "bulk_create",
                side_effect=RuntimeError("recipient write failed"),
            ),
            self.assertLogs("apps.notifications.models", level="ERROR"),
        ):
            result = Notification.objects.publish(
                self.store,
                Notification.KIND_LOW_STOCK,
                "low_stock:fail",
                "Broken alert",
                "Should roll back.",
            )
        self.assertIsNone(result)
        self.assertEqual(Notification.objects.count(), 0)
        self.assertEqual(NotificationRecipient.objects.count(), 0)

    def test_publish_integrity_error_returns_existing_and_preserves_outer_transaction(self) -> None:
        existing = Notification.objects.publish(
            self.store,
            Notification.KIND_SHIFT_VARIANCE,
            "shift_variance:99",
            "Existing variance",
            "Already saved.",
        )
        with (
            transaction.atomic(),
            patch.object(
                Notification.objects,
                "get_or_create",
                side_effect=IntegrityError("simulated duplicate key race"),
            ),
            self.assertLogs("apps.notifications.models", level="WARNING"),
        ):
            recovered = Notification.objects.publish(
                self.store,
                Notification.KIND_SHIFT_VARIANCE,
                "shift_variance:99",
                "Duplicate attempt",
                "Should recover existing.",
            )
            self.assertEqual(recovered.pk, existing.pk)
            # Outer transaction must still be usable.
            self.assertEqual(Notification.objects.count(), 1)


class NotificationAPITests(AccountTestCase):
    def setUp(self) -> None:
        super().setUp()
        self.manager = self.add_member("manager", WorkspaceMembership.ROLE_MANAGER)
        self.cashier = self.add_member("cashier", WorkspaceMembership.ROLE_CASHIER)
        self.other_owner = self.add_user("other_owner")
        self.other_store = Workspace.objects.create_with_owner(self.other_owner, "Other Shop")

    def _publish(self, store: Workspace, key: str, kind: str = Notification.KIND_LOW_STOCK):
        return Notification.objects.publish(store, kind, key, f"Title {key}", f"Msg {key}")

    def test_authentication_and_role_permissions(self) -> None:
        self.client.force_authenticate(None)
        for method, path in (
            ("get", URL),
            ("get", f"{URL}unread-count/"),
            ("post", f"{URL}read-all/"),
            ("post", f"{URL}1/read/"),
        ):
            self.assertEqual(getattr(self.client, method)(path).status_code, 401)

        self.client.force_authenticate(self.cashier)
        for method, path in (
            ("get", URL),
            ("get", f"{URL}unread-count/"),
            ("post", f"{URL}read-all/"),
            ("post", f"{URL}1/read/"),
        ):
            self.assertEqual(getattr(self.client, method)(path).status_code, 403)

    def test_no_create_or_delete_endpoints(self) -> None:
        notif = self._publish(self.store, "low_stock:nodel")
        recipient = NotificationRecipient.objects.get(notification=notif, user=self.owner)
        self.client.force_authenticate(self.owner)
        self.assertEqual(self.client.post(URL, {}, format="json").status_code, 405)
        self.assertEqual(self.client.delete(f"{URL}{recipient.id}/").status_code, 404)

    def test_list_pagination_unread_filter_and_unread_count(self) -> None:
        for i in range(22):
            self._publish(self.store, f"low_stock:{i}")
        self.client.force_authenticate(self.owner)

        page1 = self.client.get(URL)
        self.assertEqual(page1.status_code, 200)
        self.assertEqual(page1.data["count"], 22)
        self.assertEqual(len(page1.data["results"]), 20)
        # Newest first.
        self.assertEqual(page1.data["results"][0]["title"], "Title low_stock:21")
        # Exposes recipient ID, no recipient user list.
        first_item = page1.data["results"][0]
        self.assertNotIn("user", first_item)
        self.assertNotIn("recipients", first_item)
        self.assertIsNone(first_item["read_at"])

        self.assertEqual(self.client.get(f"{URL}unread-count/").data, {"unread_count": 22})

        mark = self.client.post(f"{URL}{first_item['id']}/read/")
        self.assertEqual(mark.status_code, 200)
        first_read_at = mark.data["read_at"]
        self.assertIsNotNone(first_read_at)

        # Repeated read call is harmless and preserves read_at.
        mark_again = self.client.post(f"{URL}{first_item['id']}/read/")
        self.assertEqual(mark_again.status_code, 200)
        self.assertEqual(mark_again.data["read_at"], first_read_at)

        unread_res = self.client.get(f"{URL}?unread=true")
        self.assertEqual(unread_res.data["count"], 21)
        self.assertEqual(self.client.get(f"{URL}unread-count/").data, {"unread_count": 21})

        read_all = self.client.post(f"{URL}read-all/")
        self.assertEqual(read_all.status_code, 200)
        self.assertEqual(read_all.data, {"updated": 21})
        self.assertEqual(self.client.get(f"{URL}unread-count/").data, {"unread_count": 0})

        # Manager's recipient records remain unread.
        self.client.force_authenticate(self.manager)
        self.assertEqual(self.client.get(f"{URL}unread-count/").data, {"unread_count": 22})

    def test_cross_user_cross_workspace_and_role_loss_isolation(self) -> None:
        store_notif = self._publish(self.store, "low_stock:store-a")
        other_notif = self._publish(self.other_store, "low_stock:store-b")

        owner_recipient = NotificationRecipient.objects.get(notification=store_notif, user=self.owner)
        manager_recipient = NotificationRecipient.objects.get(
            notification=store_notif, user=self.manager
        )
        other_recipient = NotificationRecipient.objects.get(
            notification=other_notif, user=self.other_owner
        )

        self.client.force_authenticate(self.owner)
        self.assertEqual(len(self.client.get(URL).data["results"]), 1)
        self.assertEqual(self.client.get(URL).data["results"][0]["id"], owner_recipient.id)

        # Cannot mark another user's recipient or another workspace's recipient as read.
        self.assertEqual(self.client.post(f"{URL}{manager_recipient.id}/read/").status_code, 404)
        self.assertEqual(self.client.post(f"{URL}{other_recipient.id}/read/").status_code, 404)
        manager_recipient.refresh_from_db()
        other_recipient.refresh_from_db()
        self.assertIsNone(manager_recipient.read_at)
        self.assertIsNone(other_recipient.read_at)

        # Switching active workspace scopes notifications to the newly opened workspace.
        WorkspaceMembership.objects.create(
            workspace=self.other_store, user=self.owner, role=WorkspaceMembership.ROLE_MANAGER
        )
        self.owner.profile.active_workspace = self.other_store
        self.owner.profile.save(update_fields=["active_workspace"])
        self.assertEqual(self.client.get(URL).data["results"], [])
        self.assertEqual(self.client.post(f"{URL}{owner_recipient.id}/read/").status_code, 404)

        # Demoting manager to cashier revokes access immediately.
        WorkspaceMembership.objects.filter(workspace=self.store, user=self.manager).update(
            role=WorkspaceMembership.ROLE_CASHIER
        )
        self.client.force_authenticate(self.manager)
        self.assertEqual(self.client.get(URL).status_code, 403)
        self.assertEqual(self.client.get(f"{URL}unread-count/").status_code, 403)
        self.assertEqual(self.client.post(f"{URL}{manager_recipient.id}/read/").status_code, 403)


class NotificationIntegrationTests(AccountTestCase):
    def setUp(self) -> None:
        super().setUp()
        self.manager = self.add_member("manager", WorkspaceMembership.ROLE_MANAGER)
        self.cashier = self.add_member("cashier", WorkspaceMembership.ROLE_CASHIER)
        self.category = Category.objects.create(workspace=self.store, name="Beverages")
        self.product = Product.objects.create(
            workspace=self.store,
            sku="COFFEE",
            name="Roasted Coffee",
            category=self.category,
            unit_price=Decimal("100.00"),
            stock=10,
            low_stock_threshold=5,
        )

    def test_shift_close_with_nonzero_variance_publishes_once_for_managers(self) -> None:
        shift = CashierShift.objects.open(self.store, self.cashier, Decimal("100.00"))
        Sale.objects.checkout(self.store, self.cashier, {"COFFEE": 1}, payment_method="cash")
        closed = CashierShift.objects.close(self.store, self.cashier, Decimal("180.00"))

        self.assertEqual(closed.variance, Decimal("-20.00"))
        notif = Notification.objects.get(key=f"shift_variance:{closed.pk}")
        self.assertEqual(notif.kind, Notification.KIND_SHIFT_VARIANCE)
        self.assertIn("-20.00", notif.message)
        self.assertEqual(
            set(notif.recipients.values_list("user_id", flat=True)),
            {self.owner.id, self.manager.id},
        )
        # Verify the cashier never received it.
        self.assertFalse(notif.recipients.filter(user=self.cashier).exists())

    def test_shift_close_with_zero_variance_does_not_publish(self) -> None:
        CashierShift.objects.open(self.store, self.cashier, Decimal("50.00"))
        closed = CashierShift.objects.close(self.store, self.cashier, Decimal("50.00"))
        self.assertEqual(closed.variance, Decimal("0.00"))
        self.assertEqual(Notification.objects.count(), 0)

    def test_shift_close_succeeds_even_when_notification_publish_fails(self) -> None:
        CashierShift.objects.open(self.store, self.cashier, Decimal("50.00"))
        with (
            patch.object(
                NotificationRecipient.objects,
                "bulk_create",
                side_effect=RuntimeError("db blip"),
            ),
            self.assertLogs("apps.notifications.models", level="ERROR"),
        ):
            closed = CashierShift.objects.close(self.store, self.cashier, Decimal("40.00"))
        self.assertIsNotNone(closed.closed_at)
        self.assertEqual(closed.variance, Decimal("-10.00"))
        self.assertEqual(Notification.objects.count(), 0)

    def test_sale_crossing_threshold_publishes_and_already_low_does_not_repeat(self) -> None:
        # 10 -> 5 crosses threshold (10 > 5 >= 5).
        Sale.objects.checkout(self.store, self.cashier, {"COFFEE": 5}, payment_method="cash")
        sale_movement = StockMovement.objects.get(
            product=self.product, movement_type=StockMovement.MovementType.SALE
        )
        notif = Notification.objects.get(key=f"low_stock:{sale_movement.pk}")
        self.assertEqual(notif.kind, Notification.KIND_LOW_STOCK)
        self.assertIn("COFFEE", notif.message)
        self.assertEqual(
            set(notif.recipients.values_list("user_id", flat=True)),
            {self.owner.id, self.manager.id},
        )

        # 5 -> 3 stays at/below threshold; must NOT publish again.
        Sale.objects.checkout(self.store, self.cashier, {"COFFEE": 2}, payment_method="cash")
        self.assertEqual(Notification.objects.count(), 1)

    def test_downward_adjustment_crossing_threshold_publishes(self) -> None:
        movement = StockMovement.objects.adjust(
            self.store,
            "COFFEE",
            self.owner,
            delta=-6,
            movement_type=StockMovement.MovementType.CORRECTION,
            reason="Damaged goods",
        )
        notif = Notification.objects.get(key=f"low_stock:{movement.pk}")
        self.assertEqual(notif.kind, Notification.KIND_LOW_STOCK)
        self.assertIn("from 10 to 4", notif.message)

    def test_failed_checkout_and_excluded_paths_do_not_publish(self) -> None:
        # Initial stock below threshold must not alert.
        low_product = Product.objects.create(
            workspace=self.store,
            sku="SUGAR",
            name="Sugar",
            category=self.category,
            unit_price=Decimal("50.00"),
            stock=2,
            low_stock_threshold=5,
        )
        StockMovement.objects.record_initial(low_product, self.owner, "Opening stock")
        self.assertEqual(Notification.objects.count(), 0)

        # Editing threshold above current stock must not alert.
        self.product.low_stock_threshold = 20
        self.product.save(update_fields=["low_stock_threshold"])
        self.assertEqual(Notification.objects.count(), 0)

        # Failed checkout rolls back and must not alert.
        self.product.low_stock_threshold = 5
        self.product.save(update_fields=["low_stock_threshold"])
        self.client.force_authenticate(self.cashier)
        fail_res = self.client.post(
            "/api/sales/checkout/",
            {"items": [{"sku": "COFFEE", "quantity": 6}, {"sku": "SUGAR", "quantity": 999}]},
            format="json",
        )
        self.assertEqual(fail_res.status_code, 400)
        self.assertEqual(Notification.objects.count(), 0)

    def test_checkout_and_adjust_succeed_when_notification_publish_fails(self) -> None:
        with (
            patch.object(
                NotificationRecipient.objects,
                "bulk_create",
                side_effect=RuntimeError("boom"),
            ),
            self.assertLogs("apps.notifications.models", level="ERROR"),
        ):
            Sale.objects.checkout(self.store, self.cashier, {"COFFEE": 6}, payment_method="cash")

        self.product.refresh_from_db()
        self.assertEqual(self.product.stock, 4)
        self.assertEqual(Notification.objects.count(), 0)

        # Bring stock back up above threshold, then fail publish during adjust.
        StockMovement.objects.adjust(
            self.store,
            "COFFEE",
            self.owner,
            delta=6,
            movement_type=StockMovement.MovementType.RESTOCK,
        )
        with (
            patch.object(
                NotificationRecipient.objects,
                "bulk_create",
                side_effect=RuntimeError("boom"),
            ),
            self.assertLogs("apps.notifications.models", level="ERROR"),
        ):
            StockMovement.objects.adjust(
                self.store,
                "COFFEE",
                self.owner,
                delta=-7,
                movement_type=StockMovement.MovementType.CORRECTION,
            )

        self.product.refresh_from_db()
        self.assertEqual(self.product.stock, 3)
        self.assertEqual(Notification.objects.count(), 0)
