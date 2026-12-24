"""Add sample categories and products to a real user's store, for development."""

from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from apps.accounts.models import WorkspaceMembership
from apps.inventory.models import Category, Product, StockMovement

User = get_user_model()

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
    """Add the sample catalog to one store. Running it again changes nothing."""

    help = "Add sample categories and products to the store of an existing user."

    def add_arguments(self, parser) -> None:
        parser.add_argument("--username", help="Whose store to fill. Sign up in the app first.")

    @transaction.atomic
    def handle(self, *args, **options) -> None:
        username = options["username"]
        if not username:
            # Exit normally: development images built earlier run this command on start.
            self.stdout.write("Nothing to do. Use --username to add sample products to a store.")
            return
        user = User.objects.filter(username=username).first()
        membership = WorkspaceMembership.objects.for_user(user) if user else None
        if membership is None:
            raise CommandError(f"No user named {username!r} with a store.")
        store = membership.workspace

        categories_by_name: dict[str, Category] = {}
        categories_created = 0
        for cat_entry in SEED_CATEGORIES:
            category, created = Category.objects.get_or_create(
                workspace=store,
                name=cat_entry["name"],
                defaults={"description": cat_entry["description"]},
            )
            if created:
                categories_created += 1
            categories_by_name[category.name] = category

        products_created = 0
        for item in SEED_PRODUCTS:
            category = categories_by_name[str(item["category"])]
            product, created = Product.objects.get_or_create(
                workspace=store,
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
                        performed_by=user,
                    )

        self.stdout.write(
            self.style.SUCCESS(
                f"Added to {store.name}: {categories_created} categories, {products_created} products."
            )
        )
