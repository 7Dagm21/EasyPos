"""Let each workspace own its categories. Data moves in 0004; PostgreSQL needs separate steps."""

import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("accounts", "0006_verify_legacy_accounts"),
        ("inventory", "0002_product_workspace"),
    ]

    operations = [
        migrations.AddField(
            model_name="category",
            name="workspace",
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.CASCADE,
                related_name="categories",
                to="accounts.workspace",
            ),
        ),
        migrations.AlterField(
            model_name="category",
            name="name",
            field=models.CharField(max_length=100),
        ),
        migrations.AlterField(
            model_name="category",
            name="slug",
            field=models.SlugField(blank=True, max_length=110),
        ),
    ]
