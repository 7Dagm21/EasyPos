# Generated for EasyPOS workspace data isolation (Inventory).

import django.db.models.deletion
from django.db import migrations, models


def backfill_product_workspace(apps, schema_editor):
    Product = apps.get_model("inventory", "Product")
    Workspace = apps.get_model("accounts", "Workspace")
    default_ws = Workspace.objects.order_by("id").first()
    if default_ws is not None:
        Product.objects.filter(workspace__isnull=True).update(workspace=default_ws)


def reverse_backfill_product_workspace(apps, schema_editor):
    Product = apps.get_model("inventory", "Product")
    Product.objects.update(workspace=None)


class Migration(migrations.Migration):

    dependencies = [
        ("accounts", "0004_workspace"),
        ("inventory", "0002_category_stockmovement_and_product_fk"),
    ]

    operations = [
        migrations.AddField(
            model_name="product",
            name="workspace",
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.CASCADE,
                related_name="products",
                to="accounts.workspace",
            ),
        ),
        migrations.AlterField(
            model_name="product",
            name="sku",
            field=models.CharField(db_index=True, max_length=32),
        ),
        migrations.RunPython(backfill_product_workspace, reverse_backfill_product_workspace),
        migrations.AddConstraint(
            model_name="product",
            constraint=models.UniqueConstraint(
                fields=("workspace", "sku"),
                name="unique_product_sku_per_workspace",
            ),
        ),
    ]
