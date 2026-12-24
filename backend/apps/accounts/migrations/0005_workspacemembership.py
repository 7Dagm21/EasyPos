# Generated for EasyPOS WorkspaceMembership RBAC model.

import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


def backfill_owner_memberships(apps, schema_editor):
    Workspace = apps.get_model("accounts", "Workspace")
    WorkspaceMembership = apps.get_model("accounts", "WorkspaceMembership")
    for ws in Workspace.objects.all():
        WorkspaceMembership.objects.get_or_create(
            workspace=ws,
            user_id=ws.owner_id,
            defaults={"role": "owner"},
        )


def reverse_backfill_owner_memberships(apps, schema_editor):
    WorkspaceMembership = apps.get_model("accounts", "WorkspaceMembership")
    WorkspaceMembership.objects.all().delete()


class Migration(migrations.Migration):

    dependencies = [
        ("accounts", "0004_workspace"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.AlterField(
            model_name="userprofile",
            name="role",
            field=models.CharField(
                choices=[("owner", "Owner"), ("manager", "Manager"), ("cashier", "Cashier")],
                default="cashier",
                max_length=20,
            ),
        ),
        migrations.CreateModel(
            name="WorkspaceMembership",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                (
                    "role",
                    models.CharField(
                        choices=[("owner", "Owner"), ("manager", "Manager"), ("cashier", "Cashier")],
                        default="cashier",
                        max_length=20,
                    ),
                ),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                (
                    "user",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="workspace_memberships",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
                (
                    "workspace",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="memberships",
                        to="accounts.workspace",
                    ),
                ),
            ],
            options={
                "ordering": ["created_at"],
            },
        ),
        migrations.AddConstraint(
            model_name="workspacemembership",
            constraint=models.UniqueConstraint(
                fields=("workspace", "user"),
                name="unique_workspace_member",
            ),
        ),
        migrations.RunPython(backfill_owner_memberships, reverse_backfill_owner_memberships),
    ]
