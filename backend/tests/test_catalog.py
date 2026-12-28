"""The public catalog: every store's products, readable without signing in."""

from datetime import timedelta

from django.db import connection
from django.test.utils import CaptureQueriesContext
from django.utils import timezone

from apps.accounts.models import Workspace
from apps.inventory.models import Category, Product
from tests.helpers import AccountTestCase

CATALOG = "/api/inventory/catalog/"


class CatalogTests(AccountTestCase):
    def setUp(self) -> None:
        super().setUp()
        self.other = Workspace.objects.create_with_owner(self.add_user("sara"), "Book House")
        self.tea = self.add_product("Green tea", "Food", self.store, description="Loose leaf")
        self.novel = self.add_product("Novel", "Books", self.other)

    def add_product(self, name: str, category: str, store, **details) -> Product:
        category, _ = Category.objects.get_or_create(workspace=store, name=category)
        details = {"unit_price": "12.50", "stock": 20, **details}
        return Product.objects.create(
            workspace=store, category=category, name=name, sku=name.upper()[:20], **details
        )

    def names(self, **filters) -> list[str]:
        response = self.client.get(CATALOG, filters)
        self.assertEqual(response.status_code, 200)
        return [product["name"] for product in response.data["results"]]

    def test_anyone_sees_every_store(self) -> None:
        self.assertEqual(self.names(), ["Novel", "Green tea"])

    def test_an_expired_token_does_not_matter(self) -> None:
        self.client.credentials(HTTP_AUTHORIZATION="Bearer expired")
        self.assertEqual(self.names(), ["Novel", "Green tea"])

    def test_only_public_details_are_shown(self) -> None:
        self.store.phone, self.store.address = "+251911223344", "Bole Road, Addis Ababa"
        self.store.save()
        today = timezone.localdate().isoformat()
        response = self.client.get(f"{CATALOG}{self.tea.pk}/")
        self.assertEqual(
            response.json(),
            {
                "id": self.tea.pk,
                "name": "Green tea",
                "description": "Loose leaf",
                "category": "Food",
                "unit_price": 12.5,
                "stock_status": "in_stock",
                "cover_image": None,
                "images": [],
                "store": {
                    "id": self.store.pk,
                    "name": "Corner Shop",
                    "phone": "+251911223344",
                    "email": "",
                    "address": "Bole Road, Addis Ababa",
                },
                "added_on": today,
                "updated_on": today,
            },
        )
        listed = self.client.get(CATALOG).json()["results"][-1]
        self.assertEqual(listed["store"], {"id": self.store.pk, "name": "Corner Shop"})

    def test_archived_and_storeless_products_are_hidden(self) -> None:
        self.tea.is_active = False
        self.tea.save()
        self.novel.workspace = None
        self.novel.save()
        self.assertEqual(self.names(), [])
        for product in (self.tea, self.novel):
            self.assertEqual(self.client.get(f"{CATALOG}{product.pk}/").status_code, 404)
        self.assertEqual(
            self.client.get(f"{CATALOG}filters/").json(), {"categories": []}
        )

    def test_search_and_filters(self) -> None:
        for filters, expected in (
            ({"search": "green"}, ["Green tea"]),
            ({"search": "books"}, ["Novel"]),
            ({"search": "corner"}, ["Green tea"]),
            ({"search": "GREEN TEA", "store": self.other.pk}, []),
            ({"store": self.other.pk}, ["Novel"]),
            ({"store": "x"}, []),
            ({"category": "food"}, ["Green tea"]),
        ):
            with self.subTest(filters):
                self.assertEqual(self.names(**filters), expected)

    def test_sorting(self) -> None:
        now = timezone.now()
        for product, days_old, price in ((self.tea, 9, "30"), (self.novel, 3, "20")):
            Product.objects.filter(pk=product.pk).update(
                created_at=now - timedelta(days=days_old), unit_price=price
            )
        self.tea.refresh_from_db()
        self.tea.save()  # Changed last.
        for sort, first in (
            ("", "Novel"),
            ("wrong", "Novel"),
            ("newest", "Novel"),
            ("oldest", "Green tea"),
            ("updated", "Green tea"),
            ("price_low", "Novel"),
            ("price_high", "Green tea"),
            ("name", "Green tea"),
        ):
            with self.subTest(sort):
                self.assertEqual(self.names(sort=sort)[0], first)

    def test_date_added(self) -> None:
        midnight = timezone.localtime().replace(hour=0, minute=0, second=0, microsecond=0)
        Product.objects.filter(pk=self.tea.pk).update(created_at=midnight - timedelta(days=6))
        self.assertEqual(self.names(added=1), ["Novel"])
        self.assertEqual(len(self.names(added=7)), 2)
        Product.objects.filter(pk=self.tea.pk).update(
            created_at=midnight - timedelta(days=6, seconds=1)
        )
        self.assertEqual(self.names(added=7), ["Novel"])
        self.assertEqual(len(self.names(added=30)), 2)
        self.assertEqual(len(self.names(added="x")), 2)

    def test_filter_choices(self) -> None:
        self.add_product("Atlas", "food", self.other)
        choices = self.client.get(f"{CATALOG}filters/").json()
        self.assertEqual([name.lower() for name in choices["categories"]], ["books", "food"])
        choices = self.client.get(f"{CATALOG}filters/", {"store": self.store.pk}).json()
        self.assertEqual(choices["categories"], ["Food"])

    def test_pages_use_the_same_number_of_queries(self) -> None:
        with CaptureQueriesContext(connection) as few:
            self.names()
        for number in range(30):
            self.add_product(f"Item {number:02}", "Food", self.store)
        with CaptureQueriesContext(connection) as many:
            self.assertEqual(len(self.names()), 24)
        self.assertEqual(len(many), len(few))
        self.assertEqual(len(self.names(page=2)), 8)

    def test_it_is_read_only(self) -> None:
        self.login("owner")
        for method in ("post", "put", "patch", "delete"):
            for path in (CATALOG, f"{CATALOG}{self.tea.pk}/"):
                response = getattr(self.client, method)(path, {"name": "Changed"}, format="json")
                self.assertEqual(response.status_code, 405)

    def test_the_stores_own_product_list_stays_private(self) -> None:
        self.assertEqual(self.client.get("/api/inventory/products/").status_code, 401)
