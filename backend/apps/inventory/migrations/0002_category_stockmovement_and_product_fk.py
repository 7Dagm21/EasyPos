# Generated manually for clean Category FK, Product.barcode, and StockMovement models.

from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion
from django.utils.text import slugify


def migrate_categories_forward(apps, schema_editor):
    Category = apps.get_model("inventory", "Category")
    Product = apps.get_model("inventory", "Product")

    used_slugs = set(Category.objects.values_list("slug", flat=True))
    by_lower_name = {c.name.lower(): c for c in Category.objects.all()}

    def get_or_create_category(raw_name: str):
        clean_name = " ".join((raw_name or "General").split()) or "General"
        key = clean_name.lower()
        if key in by_lower_name:
            return by_lower_name[key]

        base_slug = slugify(clean_name) or "category"
        candidate = base_slug[:110]
        counter = 2
        while candidate in used_slugs:
            suffix = f"-{counter}"
            candidate = f"{base_slug[: 110 - len(suffix)]}{suffix}"
            counter += 1

        used_slugs.add(candidate)
        category = Category.objects.create(name=clean_name, slug=candidate, is_active=True)
        by_lower_name[key] = category
        return category

    for product in Product.objects.all().iterator():
        product.category_fk = get_or_create_category(product.category)
        product.save(update_fields=["category_fk"])


def migrate_categories_backward(apps, schema_editor):
    Product = apps.get_model("inventory", "Product")
    for product in Product.objects.select_related("category_fk").all().iterator():
        product.category = product.category_fk.name if product.category_fk else "General"
        product.save(update_fields=["category"])


class Migration(migrations.Migration):

    dependencies = [
        ("inventory", "0001_initial"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name="Category",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("name", models.CharField(max_length=100, unique=True)),
                ("slug", models.SlugField(blank=True, max_length=110, unique=True)),
                ("description", models.CharField(blank=True, default="", max_length=255)),
                ("is_active", models.BooleanField(default=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
            ],
            options={
                "verbose_name_plural": "categories",
                "ordering": ["name"],
            },
        ),
        migrations.AddField(
            model_name="product",
            name="barcode",
            field=models.CharField(blank=True, db_index=True, default="", max_length=64),
        ),
        migrations.AddField(
            model_name="product",
            name="category_fk",
            field=models.ForeignKey(
                null=True,
                on_delete=django.db.models.deletion.PROTECT,
                related_name="products",
                to="inventory.category",
            ),
        ),
        migrations.RunPython(migrate_categories_forward, migrate_categories_backward),
        migrations.RemoveField(
            model_name="product",
            name="category",
        ),
        migrations.RenameField(
            model_name="product",
            old_name="category_fk",
            new_name="category",
        ),
        migrations.AlterField(
            model_name="product",
            name="category",
            field=models.ForeignKey(
                on_delete=django.db.models.deletion.PROTECT,
                related_name="products",
                to="inventory.category",
            ),
        ),
        migrations.AddConstraint(
            model_name="product",
            constraint=models.UniqueConstraint(
                condition=models.Q(("barcode__gt", "")),
                fields=("barcode",),
                name="unique_nonempty_product_barcode",
            ),
        ),
        migrations.CreateModel(
            name="StockMovement",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                (
                    "movement_type",
                    models.CharField(
                        choices=[
                            ("initial", "Initial Stock"),
                            ("receiving", "Receiving"),
                            ("restock", "Restock"),
                            ("correction", "Correction"),
                            ("sale", "Sale Deduction"),
                        ],
                        db_index=True,
                        max_length=20,
                    ),
                ),
                ("quantity_delta", models.IntegerField()),
                ("stock_before", models.PositiveIntegerField()),
                ("stock_after", models.PositiveIntegerField()),
                ("reason", models.CharField(blank=True, default="", max_length=255)),
                ("reference", models.CharField(blank=True, default="", max_length=64)),
                ("created_at", models.DateTimeField(auto_now_add=True, db_index=True)),
                (
                    "performed_by",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="stock_movements",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
                (
                    "product",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="stock_movements",
                        to="inventory.product",
                    ),
                ),
            ],
            options={
                "ordering": ["-created_at", "-id"],
            },
        ),
    ]
