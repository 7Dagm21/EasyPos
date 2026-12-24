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
    {"name": "Snacks", "description": "Biscuits, nuts, and sweets"},
    {"name": "Household", "description": "Cleaning supplies and paper goods"},
    {"name": "Personal Care", "description": "Soap, toothpaste, and hygiene products"},
    {"name": "General", "description": "Uncategorized general retail items"},
]

SEED_PRODUCTS = [
    {
        "sku": "SKU-101",
        "barcode": "6291000001011",
        "name": "Roasted Coffee (250g)",
        "description": "Medium roast Ethiopian beans, ground for a jebena or filter.",
        "category": "Beverages",
        "unit_price": Decimal("320.00"),
        "stock": 25,
        "low_stock_threshold": 5,
    },
    {
        "sku": "SKU-102",
        "barcode": "6291000001028",
        "name": "Spring Water (1L)",
        "description": "Still water in a recyclable bottle.",
        "category": "Beverages",
        "unit_price": Decimal("35.00"),
        "stock": 48,
        "low_stock_threshold": 10,
    },
    {
        "sku": "SKU-103",
        "barcode": "6291000001035",
        "name": "Whole Milk (1L)",
        "description": "Pasteurized. Keep refrigerated and sell within five days.",
        "category": "Dairy",
        "unit_price": Decimal("95.00"),
        "stock": 4,
        "low_stock_threshold": 5,
    },
    {
        "sku": "SKU-104",
        "barcode": "6291000001042",
        "name": "White Teff Flour (2kg)",
        "description": "Finely milled white teff for injera.",
        "category": "Staples",
        "unit_price": Decimal("280.00"),
        "stock": 18,
        "low_stock_threshold": 5,
    },
    {
        "sku": "SKU-105",
        "barcode": "6291000001059",
        "name": "Refined Sugar (1kg)",
        "description": "Fine white sugar.",
        "category": "Staples",
        "unit_price": Decimal("110.00"),
        "stock": 30,
        "low_stock_threshold": 8,
    },
    {
        "sku": "SKU-106",
        "barcode": "6291000001066",
        "name": "Sunflower Cooking Oil (1L)",
        "description": "Refined oil for frying and cooking.",
        "category": "Pantry",
        "unit_price": Decimal("245.00"),
        "stock": 3,
        "low_stock_threshold": 5,
    },
    {
        "sku": "SKU-107",
        "barcode": "6291000001073",
        "name": "Spiced Black Tea (100g)",
        "description": "Loose black tea with cinnamon, cardamom, and cloves.",
        "category": "Beverages",
        "unit_price": Decimal("140.00"),
        "stock": 22,
        "low_stock_threshold": 5,
    },
    {
        "sku": "SKU-108",
        "barcode": "6291000001080",
        "name": "Highland Wildflower Honey (500g)",
        "description": "Raw honey in a glass jar. It may crystallize when cold.",
        "category": "Pantry",
        "unit_price": Decimal("460.00"),
        "stock": 14,
        "low_stock_threshold": 4,
    },
    {
        "sku": "SKU-109",
        "barcode": "6291000001097",
        "name": "Whole Grain Bread Loaf",
        "description": "Baked every morning.",
        "category": "Bakery",
        "unit_price": Decimal("65.00"),
        "stock": 0,
        "low_stock_threshold": 5,
    },
    {
        "sku": "SKU-110",
        "barcode": "6291000001102",
        "name": "Orange Juice (1L)",
        "description": "No added sugar. Shake before serving.",
        "category": "Beverages",
        "unit_price": Decimal("155.00"),
        "stock": 16,
        "low_stock_threshold": 6,
    },
    {
        "sku": "SKU-111",
        "barcode": "6291000001119",
        "name": "Cola (500ml)",
        "description": "Best sold chilled.",
        "category": "Beverages",
        "unit_price": Decimal("45.00"),
        "stock": 60,
        "low_stock_threshold": 12,
    },
    {
        "sku": "SKU-112",
        "barcode": "6291000001126",
        "name": "Salted Butter (250g)",
        "description": "Keep refrigerated.",
        "category": "Dairy",
        "unit_price": Decimal("290.00"),
        "stock": 9,
        "low_stock_threshold": 4,
    },
    {
        "sku": "SKU-113",
        "barcode": "6291000001133",
        "name": "Natural Yogurt (500g)",
        "description": "Plain yogurt with live cultures.",
        "category": "Dairy",
        "unit_price": Decimal("120.00"),
        "stock": 0,
        "low_stock_threshold": 6,
    },
    {
        "sku": "SKU-114",
        "barcode": "6291000001140",
        "name": "Long Grain Rice (5kg)",
        "description": "Family size bag.",
        "category": "Staples",
        "unit_price": Decimal("690.00"),
        "stock": 12,
        "low_stock_threshold": 4,
    },
    {
        "sku": "SKU-115",
        "barcode": "6291000001157",
        "name": "Red Lentils (1kg)",
        "description": "Split lentils that cook in 20 minutes.",
        "category": "Staples",
        "unit_price": Decimal("175.00"),
        "stock": 20,
        "low_stock_threshold": 5,
    },
    {
        "sku": "SKU-116",
        "barcode": "6291000001164",
        "name": "Spaghetti (500g)",
        "description": "Durum wheat pasta.",
        "category": "Staples",
        "unit_price": Decimal("85.00"),
        "stock": 34,
        "low_stock_threshold": 8,
    },
    {
        "sku": "SKU-117",
        "barcode": "6291000001171",
        "name": "Berbere Spice (200g)",
        "description": "Hot chili blend for wot.",
        "category": "Pantry",
        "unit_price": Decimal("190.00"),
        "stock": 11,
        "low_stock_threshold": 4,
    },
    {
        "sku": "SKU-118",
        "barcode": "6291000001188",
        "name": "Tomato Paste (400g)",
        "description": "Double concentrated.",
        "category": "Pantry",
        "unit_price": Decimal("98.00"),
        "stock": 5,
        "low_stock_threshold": 6,
    },
    {
        "sku": "SKU-119",
        "barcode": "6291000001195",
        "name": "Butter Croissant",
        "description": "Sold by the piece.",
        "category": "Bakery",
        "unit_price": Decimal("55.00"),
        "stock": 8,
        "low_stock_threshold": 6,
    },
    {
        "sku": "SKU-120",
        "barcode": "6291000001201",
        "name": "Digestive Biscuits (400g)",
        "description": "Whole wheat biscuits.",
        "category": "Snacks",
        "unit_price": Decimal("130.00"),
        "stock": 27,
        "low_stock_threshold": 6,
    },
    {
        "sku": "SKU-121",
        "barcode": "6291000001218",
        "name": "Roasted Peanuts (200g)",
        "description": "Lightly salted. Contains nuts.",
        "category": "Snacks",
        "unit_price": Decimal("75.00"),
        "stock": 19,
        "low_stock_threshold": 5,
    },
    {
        "sku": "SKU-122",
        "barcode": "6291000001225",
        "name": "Dark Chocolate Bar (100g)",
        "description": "70% cocoa. Store below 25°C.",
        "category": "Snacks",
        "unit_price": Decimal("165.00"),
        "stock": 2,
        "low_stock_threshold": 5,
    },
    {
        "sku": "SKU-123",
        "barcode": "6291000001232",
        "name": "Laundry Powder (1kg)",
        "description": "For hand and machine washing.",
        "category": "Household",
        "unit_price": Decimal("260.00"),
        "stock": 15,
        "low_stock_threshold": 4,
    },
    {
        "sku": "SKU-124",
        "barcode": "6291000001249",
        "name": "Dish Soap (750ml)",
        "description": "Lemon scent.",
        "category": "Household",
        "unit_price": Decimal("145.00"),
        "stock": 21,
        "low_stock_threshold": 5,
    },
    {
        "sku": "SKU-125",
        "barcode": "6291000001256",
        "name": "Toilet Paper (10 rolls)",
        "description": "Two-ply, pack of ten.",
        "category": "Household",
        "unit_price": Decimal("310.00"),
        "stock": 7,
        "low_stock_threshold": 8,
    },
    {
        "sku": "SKU-126",
        "barcode": "6291000001263",
        "name": "Bar Soap (125g)",
        "description": "Mild soap for hands and body.",
        "category": "Personal Care",
        "unit_price": Decimal("48.00"),
        "stock": 40,
        "low_stock_threshold": 10,
    },
    {
        "sku": "SKU-127",
        "barcode": "6291000001270",
        "name": "Toothpaste (100ml)",
        "description": "Fluoride toothpaste, mint.",
        "category": "Personal Care",
        "unit_price": Decimal("135.00"),
        "stock": 17,
        "low_stock_threshold": 5,
    },
    {
        "sku": "SKU-128",
        "barcode": "6291000001287",
        "name": "Shampoo (400ml)",
        "description": "For all hair types.",
        "category": "Personal Care",
        "unit_price": Decimal("385.00"),
        "stock": 0,
        "low_stock_threshold": 4,
    },
    {
        "sku": "SKU-129",
        "barcode": "6291000001294",
        "name": "AA Batteries (4 pack)",
        "description": "Alkaline, 1.5 V.",
        "category": "General",
        "unit_price": Decimal("180.00"),
        "stock": 13,
        "low_stock_threshold": 4,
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
                    "description": item["description"],
                    "category": category,
                    "unit_price": item["unit_price"],
                    "stock": item["stock"],
                    "low_stock_threshold": item["low_stock_threshold"],
                    "is_active": True,
                },
            )
            if created:
                products_created += 1
                StockMovement.objects.record_initial(product, user, "Initial seeded catalog stock")

        self.stdout.write(
            self.style.SUCCESS(
                f"Added to {store.name}: {categories_created} categories, {products_created} products."
            )
        )
