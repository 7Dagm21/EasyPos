"""Database models for EasyPOS product catalog and inventory."""

from datetime import timedelta

from django.conf import settings
from django.db import models, transaction
from django.db.models import F, Q, Sum
from django.db.models.functions import TruncDate
from django.utils import timezone
from django.utils.text import slugify
from rest_framework.exceptions import ValidationError

from apps.notifications.models import Notification
from apps.uploads.models import UploadedImage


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


class ProductQuerySet(models.QuerySet["Product"]):
    def active(self) -> "ProductQuerySet":
        """Products on sale, without archived ones."""
        return self.filter(is_active=True)

    def with_details(self) -> "ProductQuerySet":
        """Loads what `ProductSerializer` shows."""
        return self.select_related("category", "cover_image").prefetch_related("images__image")

    def public(self) -> "ProductQuerySet":
        """What anyone can see without signing in: products on sale, in every store."""
        return self.active().filter(workspace__isnull=False)

    def with_stock_status(self, status: str) -> "ProductQuerySet":
        """Same rules as `Product.stock_status`."""
        if status == Product.StockStatus.SOLD_OUT:
            return self.filter(stock=0)
        if status == Product.StockStatus.LOW_STOCK:
            return self.filter(stock__gt=0, stock__lte=F("low_stock_threshold"))
        return self.filter(stock__gt=F("low_stock_threshold"))


class Product(models.Model):
    """Represents a sellable retail item tracked in a workspace's inventory."""

    class StockStatus(models.TextChoices):
        IN_STOCK = "in_stock", "In stock"
        LOW_STOCK = "low_stock", "Low stock"
        SOLD_OUT = "sold_out", "Sold out"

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
    description = models.CharField(max_length=1000, blank=True, default="")
    cover_image = models.ForeignKey(
        UploadedImage, on_delete=models.SET_NULL, related_name="cover_of", null=True, blank=True
    )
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

    objects = ProductQuerySet.as_manager()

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
    def stock_status(self) -> "Product.StockStatus":
        """Return canonical inventory availability status."""
        if self.stock == 0:
            return self.StockStatus.SOLD_OUT
        if self.stock <= self.low_stock_threshold:
            return self.StockStatus.LOW_STOCK
        return self.StockStatus.IN_STOCK

    @transaction.atomic
    def set_images(self, **changes) -> None:
        """Replace the `cover_image`, the other `images`, or both. Anything left out stays."""
        before = {self.cover_image_id, *self.images.values_list("image", flat=True)}
        if "cover_image" in changes:
            self.cover_image = changes["cover_image"]
            self.save(update_fields=["cover_image", "updated_at"])
        if "images" in changes:
            self.images.all().delete()
            ProductImage.objects.bulk_create(
                ProductImage(product=self, image=image, position=position)
                for position, image in enumerate(changes["images"])
            )
        after = {self.cover_image_id, *self.images.values_list("image", flat=True)}
        UploadedImage.objects.delete_unused(before - after - {None})


class ProductImage(models.Model):
    """One more picture of a product, besides its cover."""

    MAX_PER_PRODUCT = 4

    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="images")
    image = models.ForeignKey(
        UploadedImage, on_delete=models.CASCADE, related_name="product_images"
    )
    position = models.PositiveSmallIntegerField(help_text="Counted from 0, in the order shown.")

    class Meta:
        ordering = ["position"]
        constraints = [
            models.UniqueConstraint(
                fields=["product", "position"], name="unique_image_position_per_product"
            ),
            models.CheckConstraint(
                condition=Q(position__lt=4), name="at_most_four_images_per_product"
            ),
        ]

    def __str__(self) -> str:
        return f"{self.product} ({self.position + 1})"


class StockMovementManager(models.Manager["StockMovement"]):
    """The only way stock changes: each method updates the product and records why."""

    def _change(self, product: Product, delta: int, **details) -> "StockMovement":
        """Save the new stock level and return its movement, not saved yet.

        The product row must be locked, or have just been created.
        """
        before = product.stock
        product.stock = before + delta
        product.save(update_fields=["stock", "updated_at"])
        return self.model(
            product=product,
            quantity_delta=delta,
            stock_before=before,
            stock_after=product.stock,
            **details,
        )

    def record_initial(self, product: Product, user, reason: str) -> "StockMovement | None":
        """Record the stock a new product was created with."""
        if product.stock == 0:
            return None
        return self.create(
            product=product,
            movement_type=self.model.MovementType.INITIAL,
            quantity_delta=product.stock,
            stock_before=0,
            stock_after=product.stock,
            reason=reason,
            performed_by=user,
        )

    def _publish_low_stock(self, movement: "StockMovement") -> None:
        """Publish an alert when a saved movement crosses at or below the threshold."""
        if movement.pk is None:
            return
        product = movement.product
        threshold = product.low_stock_threshold
        if movement.stock_before > threshold >= movement.stock_after:
            Notification.objects.publish(
                workspace=product.workspace,
                kind=Notification.KIND_LOW_STOCK,
                key=f"low_stock:{movement.pk}",
                title=f"Low stock: {product.name}",
                message=(
                    f"{product.name} ({product.sku}) dropped from {movement.stock_before} "
                    f"to {movement.stock_after} units (threshold: {threshold})."
                ),
            )

    @transaction.atomic
    def adjust(
        self,
        workspace,
        sku: str,
        user,
        *,
        delta: int | None = None,
        new_stock: int | None = None,
        **details,
    ) -> "StockMovement":
        """Add or remove `delta` units, or set the stock to a counted number."""
        product = (
            Product.objects.active()
            .select_for_update()
            .filter(workspace=workspace, sku=sku)
            .first()
        )
        if product is None:
            raise ValidationError({"sku": f"There is no active product with SKU {sku}."})
        if new_stock is not None:
            delta = new_stock - product.stock
        if not delta:
            raise ValidationError({"detail": f"The stock is already {product.stock}."})
        if product.stock + delta < 0:
            raise ValidationError(
                {"detail": f"Only {product.stock} in stock, so {-delta} can't be removed."}
            )
        movement = self._change(product, delta, performed_by=user, **details)
        movement.save()
        self._publish_low_stock(movement)
        return movement

    def record_sale(
        self, products: dict[str, Product], quantities: dict[str, int], user, receipt_number: str
    ) -> None:
        """Take sold units off products locked by the caller, both given by SKU."""
        movements = self.bulk_create(
            self._change(
                products[sku],
                -quantity,
                movement_type=self.model.MovementType.SALE,
                reason="POS checkout sale",
                reference=receipt_number,
                performed_by=user,
            )
            for sku, quantity in quantities.items()
        )
        for movement in movements:
            self._publish_low_stock(movement)

    def best_sellers(self, workspace, days: int, limit: int) -> list[dict]:
        """The active products that sold the most units over `days`, including today."""
        first = timezone.localdate() - timedelta(days=days - 1)
        return list(
            self.filter(
                product__workspace=workspace,
                product__is_active=True,
                movement_type=self.model.MovementType.SALE,
                created_at__date__gte=first,
            )
            .order_by()
            .values("product_id", name=F("product__name"))
            .annotate(units_sold=-Sum("quantity_delta"))
            .order_by("-units_sold", "name")[:limit]
        )

    def daily_totals(self, workspace, days: int, sku: str = "") -> list[dict]:
        """Units added and removed on each of the last `days` days, including today.

        Covers the whole store, or one product when `sku` is given.

        Opening stock is left out: adding a catalog would dwarf the everyday changes.
        """
        today = timezone.localdate()
        first = today - timedelta(days=days - 1)
        movements = self.filter(product__workspace=workspace, created_at__date__gte=first)
        if sku:
            movements = movements.filter(product__sku=sku)
        rows = (
            movements.exclude(movement_type=self.model.MovementType.INITIAL)
            .order_by()  # The default ordering would split the days into single movements.
            .annotate(date=TruncDate("created_at"))
            .values("date")
            .annotate(
                units_in=Sum("quantity_delta", filter=Q(quantity_delta__gt=0), default=0),
                units_out=-Sum("quantity_delta", filter=Q(quantity_delta__lt=0), default=0),
            )
        )
        by_date = {row["date"]: row for row in rows}
        dates = (first + timedelta(days=offset) for offset in range(days))
        return [by_date.get(date, {"date": date, "units_in": 0, "units_out": 0}) for date in dates]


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

    objects = StockMovementManager()

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self) -> str:
        sign = "+" if self.quantity_delta >= 0 else ""
        return f"{self.product.sku} {self.movement_type} ({sign}{self.quantity_delta})"
