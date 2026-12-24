"""Move products and sales that predate workspaces into one workspace shared by the legacy staff."""

from django.db import migrations
from django.db.migrations.recorder import MigrationRecorder


def adopt_legacy_store(apps, schema_editor):
    alias = schema_editor.connection.alias
    User = apps.get_model("auth", "User")
    UserProfile = apps.get_model("accounts", "UserProfile")
    Workspace = apps.get_model("accounts", "Workspace")
    WorkspaceMembership = apps.get_model("accounts", "WorkspaceMembership")
    Product = apps.get_model("inventory", "Product")
    Sale = apps.get_model("sales", "Sale")

    products = Product.objects.using(alias).filter(workspace__isnull=True)
    sales = Sale.objects.using(alias).filter(workspace__isnull=True)
    if not products.exists() and not sales.exists():
        return

    introduced = (
        MigrationRecorder(schema_editor.connection)
        .migration_qs.filter(app="accounts", name="0004_workspace")
        .first()
    )
    if introduced is None:
        return

    # Accounts registered after workspaces arrived must never gain access to the old store.
    legacy_users = list(
        User.objects.using(alias)
        .filter(is_active=True, date_joined__lt=introduced.applied)
        .order_by("id")
    )
    roles = dict(UserProfile.objects.using(alias).values_list("user_id", "role"))
    member_ids = set(WorkspaceMembership.objects.using(alias).values_list("user_id", flat=True))
    workspaces = {ws.owner_id: ws for ws in Workspace.objects.using(alias).all()}

    candidates = [u for u in legacy_users if u.id in workspaces or u.id not in member_ids]
    if not candidates:
        print("\n  No pre-workspace account found; legacy products and sales left unassigned.")
        return

    def owner_rank(user):
        is_manager = roles.get(user.id) in ("owner", "manager")
        return (not is_manager, not user.is_superuser, user.id)

    owner = min(candidates, key=owner_rank)
    workspace = workspaces.get(owner.id)
    if workspace is None:
        workspace = Workspace.objects.using(alias).create(owner=owner, name="Main Store")

    for user in legacy_users:
        if user.id == owner.id:
            role = "owner"
        elif user.id in member_ids or user.id in workspaces:
            continue
        else:
            role = "manager" if roles.get(user.id) in ("owner", "manager") else "cashier"
        WorkspaceMembership.objects.using(alias).get_or_create(
            workspace=workspace, user=user, defaults={"role": role}
        )

    # SKUs are unique per workspace, so a product whose SKU is already taken stays unassigned.
    taken_skus = set(
        Product.objects.using(alias).filter(workspace=workspace).values_list("sku", flat=True)
    )
    conflicts = 0
    for product in products.order_by("id"):
        if product.sku in taken_skus:
            conflicts += 1
            continue
        Product.objects.using(alias).filter(pk=product.pk).update(workspace=workspace)
        taken_skus.add(product.sku)
    if conflicts:
        print(f"\n  {conflicts} legacy product(s) left unassigned: SKU already in the workspace.")

    sales.update(workspace=workspace)


class Migration(migrations.Migration):

    dependencies = [
        ("accounts", "0006_verify_legacy_accounts"),
        ("inventory", "0002_product_workspace"),
        ("sales", "0002_sale_workspace"),
    ]

    operations = [
        migrations.RunPython(adopt_legacy_store, migrations.RunPython.noop),
    ]
