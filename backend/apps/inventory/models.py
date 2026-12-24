"""Database models for EasyPOS product catalog and inventory."""

from django.conf import settings
from django.db import models
from django.db.models import Q
from django.utils.text import slugify


class Category(models.Model):
    """Product category for organizing a workspace's retail catalog."""

    workspace = models.ForeignKey(
        "accounts.Workspace",
        on_delete=models.CASCADE,
        related_name="categories",
        null=True,
        blank=True,
    )
    name = models.CharField(max_length=100)
    slug = models.SlugField(max_length=110, blank=True)
    description = models.CharField(max_length=255, blank=True, default="")
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]
        verbose_name_plural = "categories"
        constraints = [
            models.UniqueConstraint(
                fields=["workspace", "name"],
                name="unique_category_name_per_workspace",
            ),
            models.UniqueConstraint(
                fields=["workspace", "slug"],
                name="unique_category_slug_per_workspace",
            ),
        ]

    def __str__(self) -> str:
        return self.name

    def _build_unique_slug(self) -> str:
        base_slug = slugify(self.name) or "category"
        candidate = base_slug[:110]
        counter = 2
        siblings = Category.objects.filter(workspace=self.workspace_id).exclude(pk=self.pk)
        while siblings.filter(slug=candidate).exists():
            suffix = f"-{counter}"
            candidate = f"{base_slug[: 110 - len(suffix)]}{suffix}"
            counter += 1
        return candidate

    def save(self, *args, **kwargs) -> None:
        self.name = " ".join(self.name.split())
        if not self.slug:
            self.slug = self._build_unique_slug()
        super().save(*args, **kwargs)


class Product(models.Model):
    """Represents a sellable retail item tracked in a workspace's inventory."""

    workspace = models.ForeignKey(
        "accounts.Workspace",
        on_delete=models.CASCADE,
        related_name="products",
        null=True,
        blank=True,
    )
    sku = models.CharField(max_length=32, db_index=True)
    barcode = models.CharField(max_length=64, blank=True, default="", db_index=True)
    name = models.CharField(max_length=255)
    category = models.ForeignKey(
        Category,
        on_delete=models.RESTRICT,
        related_name="products",
    )
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)
    stock = models.PositiveIntegerField(default=0)
    low_stock_threshold = models.PositiveIntegerField(default=5)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["sku"]
        constraints = [
            models.UniqueConstraint(
                fields=["workspace", "sku"],
                name="unique_product_sku_per_workspace",
            ),
            models.UniqueConstraint(
                fields=["workspace", "barcode"],
                condition=Q(barcode__gt=""),
                name="unique_product_barcode_per_workspace",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.sku} - {self.name}"

    @property
    def stock_status(self) -> str:
        """Return canonical inventory availability status."""
        if self.stock == 0:
            return "sold_out"
        if self.stock <= self.low_stock_threshold:
            return "low_stock"
        return "in_stock"


class StockMovement(models.Model):
    """Immutable audit log entry for every stock quantity change."""

    class MovementType(models.TextChoices):
        INITIAL = "initial", "Initial Stock"
        RECEIVING = "receiving", "Receiving"
        RESTOCK = "restock", "Restock"
        CORRECTION = "correction", "Correction"
        SALE = "sale", "Sale Deduction"

    product = models.ForeignKey(
        Product,
        on_delete=models.CASCADE,
        related_name="stock_movements",
    )
    movement_type = models.CharField(
        max_length=20,
        choices=MovementType.choices,
        db_index=True,
    )
    quantity_delta = models.IntegerField()
    stock_before = models.PositiveIntegerField()
    stock_after = models.PositiveIntegerField()
    reason = models.CharField(max_length=255, blank=True, default="")
    reference = models.CharField(max_length=64, blank=True, default="")
    performed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="stock_movements",
    )
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self) -> str:
        sign = "+" if self.quantity_delta >= 0 else ""
        return f"{self.product.sku} {self.movement_type} ({sign}{self.quantity_delta})"
