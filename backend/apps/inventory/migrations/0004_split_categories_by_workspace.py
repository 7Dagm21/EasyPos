"""Give every workspace its own copy of the categories it uses."""

from django.db import migrations


def split_categories(apps, schema_editor):
    alias = schema_editor.connection.alias
    Category = apps.get_model("inventory", "Category").objects.using(alias)
    Product = apps.get_model("inventory", "Product").objects.using(alias)
    Workspace = apps.get_model("accounts", "Workspace").objects.using(alias)
    all_workspaces = list(Workspace.order_by("id").values_list("id", flat=True))

    for category in list(Category.filter(workspace__isnull=True).order_by("id")):
        products = Product.filter(category_id=category.id)
        used_by = sorted(
            set(products.filter(workspace__isnull=False).values_list("workspace_id", flat=True))
        )
        # Nobody recorded who created an unused category, so every store keeps it.
        targets = used_by or all_workspaces
        # Products without a workspace keep the original row, which then stays unassigned too.
        if targets and not products.filter(workspace__isnull=True).exists():
            Category.filter(pk=category.pk).update(workspace_id=targets[0])
            targets = targets[1:]
        for workspace_id in targets:
            copy = Category.create(
                workspace_id=workspace_id,
                name=category.name,
                slug=category.slug,
                description=category.description,
                is_active=category.is_active,
            )
            products.filter(workspace_id=workspace_id).update(category_id=copy.id)


def merge_categories(apps, schema_editor):
    """Return to one shared list, where names and slugs are unique across all workspaces."""
    alias = schema_editor.connection.alias
    Category = apps.get_model("inventory", "Category").objects.using(alias)
    Product = apps.get_model("inventory", "Product").objects.using(alias)
    kept: dict[str, int] = {}
    used_slugs: set[str] = set()

    for category in list(Category.order_by("id")):
        if category.name in kept:
            Product.filter(category_id=category.id).update(category_id=kept[category.name])
            Category.filter(pk=category.pk).delete()
            continue
        slug, counter = category.slug, 2
        while slug in used_slugs:
            suffix = f"-{counter}"
            slug = f"{category.slug[: 110 - len(suffix)]}{suffix}"
            counter += 1
        Category.filter(pk=category.pk).update(workspace_id=None, slug=slug)
        kept[category.name] = category.id
        used_slugs.add(slug)


class Migration(migrations.Migration):

    dependencies = [
        ("inventory", "0003_category_workspace"),
        # Legacy products must be in a workspace before their categories follow them.
        ("sales", "0003_adopt_legacy_store"),
    ]

    operations = [
        migrations.RunPython(split_categories, merge_categories),
    ]
