"""Management command to seed idempotent POS users and sample inventory products."""

from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.db import transaction

from apps.accounts.models import UserProfile, Workspace
from apps.inventory.models import Product

User = get_user_model()

SEED_USERS = [
    {
        "username": "cashier1",
        "password": "1234",
        "full_name": "Abebe Kebede",
        "role": UserProfile.ROLE_CASHIER,
        "is_staff": False,
        "is_superuser": False,
    },
    {
        "username": "manager1",
        "password": "9999",
        "full_name": "Sara Tesfaye",
        "role": UserProfile.ROLE_MANAGER,
        "is_staff": True,
        "is_superuser": False,
    },
]

SEED_PRODUCTS = [
    {
        "sku": "SKU-101",
        "name": "Roasted Coffee (250g)",
        "category": "Beverages",
        "unit_price": Decimal("320.00"),
        "stock": 25,
        "low_stock_threshold": 5,
    },
    {
        "sku": "SKU-102",
        "name": "Spring Water (1L)",
        "category": "Beverages",
        "unit_price": Decimal("35.00"),
        "stock": 48,
        "low_stock_threshold": 10,
    },
    {
        "sku": "SKU-103",
        "name": "Whole Milk (1L)",
        "category": "Dairy",
        "unit_price": Decimal("95.00"),
        "stock": 4,
        "low_stock_threshold": 5,
    },
    {
        "sku": "SKU-104",
        "name": "White Teff Flour (2kg)",
        "category": "Staples",
        "unit_price": Decimal("280.00"),
        "stock": 18,
        "low_stock_threshold": 5,
    },
    {
        "sku": "SKU-105",
        "name": "Refined Sugar (1kg)",
        "category": "Staples",
        "unit_price": Decimal("110.00"),
        "stock": 30,
        "low_stock_threshold": 8,
    },
    {
        "sku": "SKU-106",
        "name": "Sunflower Cooking Oil (1L)",
        "category": "Pantry",
        "unit_price": Decimal("245.00"),
        "stock": 3,
        "low_stock_threshold": 5,
    },
    {
        "sku": "SKU-107",
        "name": "Spiced Black Tea (100g)",
        "category": "Beverages",
        "unit_price": Decimal("140.00"),
        "stock": 22,
        "low_stock_threshold": 5,
    },
    {
        "sku": "SKU-108",
        "name": "Highland Wildflower Honey (500g)",
        "category": "Pantry",
        "unit_price": Decimal("460.00"),
        "stock": 14,
        "low_stock_threshold": 4,
    },
]


class Command(BaseCommand):
    """Create initial POS users and sample retail inventory without duplicating existing rows."""

    help = "Seed initial EasyPOS users (cashier1, manager1) and sample inventory products."

    @transaction.atomic
    def handle(self, *args, **options) -> None:
        users_created = 0
        default_workspace = None
        for entry in SEED_USERS:
            user, created = User.objects.get_or_create(
                username=entry["username"],
                defaults={
                    "is_staff": entry["is_staff"],
                    "is_superuser": entry["is_superuser"],
                },
            )
            if created:
                user.set_password(entry["password"])
                user.save(update_fields=["password"])
                users_created += 1

            UserProfile.objects.get_or_create(
                user=user,
                defaults={
                    "full_name": entry["full_name"],
                    "role": entry["role"],
                    "is_email_verified": True,
                },
            )
            ws, _ = Workspace.objects.get_or_create(
                owner=user,
                defaults={
                    "name": f"{entry['full_name']}'s Workspace",
                    "description": "Seeded private EasyPOS workspace.",
                },
            )
            if default_workspace is None:
                default_workspace = ws

        products_created = 0
        for item in SEED_PRODUCTS:
            _, created = Product.objects.get_or_create(
                workspace=default_workspace,
                sku=item["sku"],
                defaults={
                    "name": item["name"],
                    "category": item["category"],
                    "unit_price": item["unit_price"],
                    "stock": item["stock"],
                    "low_stock_threshold": item["low_stock_threshold"],
                    "is_active": True,
                },
            )
            if created:
                products_created += 1

        self.stdout.write(
            self.style.SUCCESS(
                f"Seed complete: {users_created} new user(s), {products_created} new product(s)."
            )
        )
