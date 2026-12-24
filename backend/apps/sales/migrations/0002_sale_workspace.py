# Generated for EasyPOS workspace data isolation (Sales).

import django.db.models.deletion
from django.db import migrations, models


def backfill_sale_workspace(apps, schema_editor):
    Sale = apps.get_model("sales", "Sale")
    Workspace = apps.get_model("accounts", "Workspace")
    for sale in Sale.objects.filter(workspace__isnull=True).select_related("cashier"):
        ws = Workspace.objects.filter(owner_id=sale.cashier_id).first()
        if ws is not None:
            sale.workspace = ws
            sale.save(update_fields=["workspace"])


def reverse_backfill_sale_workspace(apps, schema_editor):
    Sale = apps.get_model("sales", "Sale")
    Sale.objects.update(workspace=None)


class Migration(migrations.Migration):

    dependencies = [
        ("accounts", "0004_workspace"),
        ("sales", "0001_initial"),
    ]

    operations = [
        migrations.AddField(
            model_name="sale",
            name="workspace",
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.CASCADE,
                related_name="sales",
                to="accounts.workspace",
            ),
        ),
        migrations.RunPython(backfill_sale_workspace, reverse_backfill_sale_workspace),
    ]
