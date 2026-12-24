"""Management command to seed idempotent POS users, categories, and sample inventory products."""

from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.db import transaction

from apps.accounts.models import UserProfile, Workspace, WorkspaceMembership
from apps.inventory.models import Category, Product, StockMovement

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

SEED_CATEGORIES = [
    {"name": "Beverages", "description": "Coffee, tea, bottled water, and soft drinks"},
    {"name": "Dairy", "description": "Fresh milk, butter, and dairy staples"},
    {"name": "Staples", "description": "Flour, grains, sugar, and everyday essentials"},
    {"name": "Pantry", "description": "Cooking oils, honey, spices, and jarred goods"},
    {"name": "Bakery", "description": "Freshly baked bread and pastries"},
    {"name": "General", "description": "Uncategorized general retail items"},
]

SEED_PRODUCTS = [
    {
        "sku": "SKU-101",
        "barcode": "6291000001011",
        "name": "Roasted Coffee (250g)",
        "category": "Beverages",
        "unit_price": Decimal("320.00"),
        "stock": 25,
        "low_stock_threshold": 5,
    },
    {
        "sku": "SKU-102",
        "barcode": "6291000001028",
        "name": "Spring Water (1L)",
        "category": "Beverages",
        "unit_price": Decimal("35.00"),
        "stock": 48,
        "low_stock_threshold": 10,
    },
    {
        "sku": "SKU-103",
        "barcode": "6291000001035",
        "name": "Whole Milk (1L)",
        "category": "Dairy",
        "unit_price": Decimal("95.00"),
        "stock": 4,
        "low_stock_threshold": 5,
    },
    {
        "sku": "SKU-104",
        "barcode": "6291000001042",
        "name": "White Teff Flour (2kg)",
        "category": "Staples",
        "unit_price": Decimal("280.00"),
        "stock": 18,
        "low_stock_threshold": 5,
    },
    {
        "sku": "SKU-105",
        "barcode": "6291000001059",
        "name": "Refined Sugar (1kg)",
        "category": "Staples",
        "unit_price": Decimal("110.00"),
        "stock": 30,
        "low_stock_threshold": 8,
    },
    {
        "sku": "SKU-106",
        "barcode": "6291000001066",
        "name": "Sunflower Cooking Oil (1L)",
        "category": "Pantry",
        "unit_price": Decimal("245.00"),
        "stock": 3,
        "low_stock_threshold": 5,
    },
    {
        "sku": "SKU-107",
        "barcode": "6291000001073",
        "name": "Spiced Black Tea (100g)",
        "category": "Beverages",
        "unit_price": Decimal("140.00"),
        "stock": 22,
        "low_stock_threshold": 5,
    },
    {
        "sku": "SKU-108",
        "barcode": "6291000001080",
        "name": "Highland Wildflower Honey (500g)",
        "category": "Pantry",
        "unit_price": Decimal("460.00"),
        "stock": 14,
        "low_stock_threshold": 4,
    },
    {
        "sku": "SKU-109",
        "barcode": "6291000001097",
        "name": "Whole Grain Bread Loaf",
        "category": "Bakery",
        "unit_price": Decimal("65.00"),
        "stock": 0,
        "low_stock_threshold": 5,
    },
]


class Command(BaseCommand):
    """Create initial POS users, categories, and sample retail inventory without duplicating existing rows."""

    help = "Seed initial EasyPOS users (cashier1, manager1), categories, and sample inventory products."

    @transaction.atomic
    def handle(self, *args, **options) -> None:
        users_created = 0
        default_workspace = None
        default_actor = None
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
            # Reuse the workspace the user already belongs to, e.g. one adopted from a legacy database.
            membership = (
                WorkspaceMembership.objects.select_related("workspace").filter(user=user).first()
            )
            if membership is not None:
                ws = membership.workspace
            else:
                ws, _ = Workspace.objects.get_or_create(
                    owner=user,
                    defaults={
                        "name": f"{entry['full_name']}'s Workspace",
                        "description": "Seeded private EasyPOS workspace.",
                    },
                )
                WorkspaceMembership.objects.get_or_create(
                    workspace=ws,
                    user=user,
                    defaults={"role": WorkspaceMembership.ROLE_OWNER},
                )
            if default_workspace is None:
                default_workspace = ws
            if entry["role"] == UserProfile.ROLE_MANAGER:
                default_actor = user

        categories_by_name: dict[str, Category] = {}
        categories_created = 0
        for cat_entry in SEED_CATEGORIES:
            category, created = Category.objects.get_or_create(
                workspace=default_workspace,
                name=cat_entry["name"],
                defaults={"description": cat_entry["description"]},
            )
            if created:
                categories_created += 1
            categories_by_name[category.name] = category

        products_created = 0
        for item in SEED_PRODUCTS:
            category = categories_by_name[item["category"]]
            product, created = Product.objects.get_or_create(
                workspace=default_workspace,
                sku=item["sku"],
                defaults={
                    "barcode": item["barcode"],
                    "name": item["name"],
                    "category": category,
                    "unit_price": item["unit_price"],
                    "stock": item["stock"],
                    "low_stock_threshold": item["low_stock_threshold"],
                    "is_active": True,
                },
            )
            if created:
                products_created += 1
                if product.stock > 0:
                    StockMovement.objects.create(
                        product=product,
                        movement_type=StockMovement.MovementType.INITIAL,
                        quantity_delta=product.stock,
                        stock_before=0,
                        stock_after=product.stock,
                        reason="Initial seeded catalog stock",
                        performed_by=default_actor,
                    )

        self.stdout.write(
            self.style.SUCCESS(
                f"Seed complete: {users_created} new user(s), "
                f"{categories_created} new categor(ies), {products_created} new product(s)."
            )
        )
