"""Make category names, slugs, and product barcodes unique per workspace."""

import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("inventory", "0004_split_categories_by_workspace"),
    ]

    operations = [
        # RESTRICT still blocks deleting a used category, but lets a whole workspace be deleted.
        migrations.AlterField(
            model_name="product",
            name="category",
            field=models.ForeignKey(
                on_delete=django.db.models.deletion.RESTRICT,
                related_name="products",
                to="inventory.category",
            ),
        ),
        migrations.AddConstraint(
            model_name="category",
            constraint=models.UniqueConstraint(
                fields=("workspace", "name"), name="unique_category_name_per_workspace"
            ),
        ),
        migrations.AddConstraint(
            model_name="category",
            constraint=models.UniqueConstraint(
                fields=("workspace", "slug"), name="unique_category_slug_per_workspace"
            ),
        ),
        migrations.RemoveConstraint(
            model_name="product",
            name="unique_nonempty_product_barcode",
        ),
        migrations.AddConstraint(
            model_name="product",
            constraint=models.UniqueConstraint(
                condition=models.Q(("barcode__gt", "")),
                fields=("workspace", "barcode"),
                name="unique_product_barcode_per_workspace",
            ),
        ),
    ]
