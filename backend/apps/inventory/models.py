"""Database models for EasyPOS product inventory."""

from django.db import models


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
    name = models.CharField(max_length=255)
    category = models.CharField(max_length=100, default="General")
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
            )
        ]

    def __str__(self) -> str:
        return f"{self.sku} - {self.name}"
