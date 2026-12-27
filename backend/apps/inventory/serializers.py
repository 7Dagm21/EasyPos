"""Serializers for EasyPOS product categories, catalog products, and stock movements."""

from decimal import Decimal
from typing import cast

from django.db import transaction
from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from apps.accounts.models import Workspace
from apps.accounts.permissions import get_user_workspace
from apps.inventory.models import Category, Product, ProductImage, StockMovement
from apps.uploads.models import UploadedImage
from apps.uploads.serializers import ImageField, ImageSerializer

# Far above any real shelf, and small enough that totals always fit the database column.
MAX_UNITS = 1_000_000


class CategorySummarySerializer(serializers.ModelSerializer):
    """Lightweight read-only category representation embedded in Product payloads."""

    class Meta:
        model = Category
        fields = ["id", "name", "slug"]


class CategorySerializer(serializers.ModelSerializer):
    """Serializer for creating, renaming, and listing product categories."""

    product_count = serializers.IntegerField(read_only=True, default=0)
    low_stock_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Category
        fields = [
            "id",
            "name",
            "slug",
            "description",
            "is_active",
            "product_count",
            "low_stock_count",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "slug", "product_count", "low_stock_count", "created_at", "updated_at"]

    def validate_name(self, value: str) -> str:
        normalized = " ".join(value.split())
        if not normalized:
            raise serializers.ValidationError("Category name cannot be blank.")
        workspace = get_user_workspace(self.context["request"].user)
        qs = Category.objects.filter(workspace=workspace, name__iexact=normalized)
        if self.instance is not None:
            qs = qs.exclude(pk=cast(Category, self.instance).pk)
        if qs.exists():
            raise serializers.ValidationError("A category with this name already exists.")
        return normalized

    def update(self, instance: Category, validated_data: dict) -> Category:
        name_changed = "name" in validated_data and validated_data["name"] != instance.name
        for attr, val in validated_data.items():
            setattr(instance, attr, val)
        if name_changed:
            instance.slug = ""
        instance.save()
        return instance


def product_image_links(product: Product) -> list[dict]:
    return [links for item in product.images.all() if (links := item.image.links())]


class CatalogStoreSerializer(serializers.ModelSerializer):
    """The store a public product is sold in."""

    class Meta:
        model = Workspace
        fields = ["id", "name"]


class CatalogStoreDetailsSerializer(CatalogStoreSerializer):
    """The store with the contact details its owner made public."""

    class Meta(CatalogStoreSerializer.Meta):
        fields = ["id", "name", "phone", "email", "address"]


class CatalogProductSerializer(serializers.ModelSerializer):
    """A product as anyone can see it. Stock numbers, SKUs, and barcodes stay inside the store."""

    category = serializers.CharField(source="category.name")
    unit_price = serializers.DecimalField(max_digits=10, decimal_places=2, coerce_to_string=False)
    stock_status = serializers.ChoiceField(choices=Product.StockStatus.choices)
    cover_image = ImageField()
    images = serializers.SerializerMethodField()
    store = CatalogStoreSerializer(source="workspace")

    class Meta:
        model = Product
        fields = [
            "id",
            "name",
            "description",
            "category",
            "unit_price",
            "stock_status",
            "cover_image",
            "images",
            "store",
        ]
        read_only_fields = fields

    @extend_schema_field(ImageSerializer(many=True))
    def get_images(self, product: Product) -> list[dict]:
        return product_image_links(product)


class CatalogProductDetailsSerializer(CatalogProductSerializer):
    """One public product, for its own page."""

    store = CatalogStoreDetailsSerializer(source="workspace")
    # Days only: the exact time of the last change is often that of the last sale.
    added_on = serializers.DateTimeField(source="created_at", format="%Y-%m-%d")
    updated_on = serializers.DateTimeField(source="updated_at", format="%Y-%m-%d")

    class Meta(CatalogProductSerializer.Meta):
        fields = [*CatalogProductSerializer.Meta.fields, "added_on", "updated_on"]
        read_only_fields = fields


class CatalogFiltersSerializer(serializers.Serializer):
    """The category names the public products can be narrowed down to."""

    categories = serializers.ListField(child=serializers.CharField())


class ProductSerializer(serializers.ModelSerializer):
    """Serializer for creating, updating, and listing catalog products.

    Pictures are uploaded to `/api/uploads/` first, then saved here by ID.
    """

    cover_image = ImageField()
    cover_image_id = serializers.PrimaryKeyRelatedField(
        source="cover_image",
        queryset=UploadedImage.objects.all(),
        allow_null=True,
        write_only=True,
        required=False,
    )
    images = serializers.SerializerMethodField()
    image_ids = serializers.ListField(
        source="images",
        child=serializers.PrimaryKeyRelatedField(queryset=UploadedImage.objects.all()),
        max_length=ProductImage.MAX_PER_PRODUCT,
        write_only=True,
        required=False,
    )

    category = CategorySummarySerializer(read_only=True)
    category_id = serializers.PrimaryKeyRelatedField(
        source="category",
        queryset=Category.objects.all(),
        write_only=True,
    )
    unit_price = serializers.DecimalField(
        max_digits=10,
        decimal_places=2,
        min_value=Decimal("0.01"),
        coerce_to_string=False,
    )
    stock = serializers.IntegerField(min_value=0, max_value=MAX_UNITS, default=0)
    stock_status = serializers.CharField(read_only=True)
    stock_status_label = serializers.CharField(source="stock_status.label", read_only=True)

    class Meta:
        model = Product
        fields = [
            "id",
            "sku",
            "barcode",
            "name",
            "description",
            "cover_image",
            "cover_image_id",
            "images",
            "image_ids",
            "category",
            "category_id",
            "unit_price",
            "stock",
            "low_stock_threshold",
            "stock_status",
            "stock_status_label",
            "is_active",
            "updated_at",
        ]
        read_only_fields = ["id", "stock_status", "stock_status_label", "updated_at"]

    def get_fields(self):
        fields = super().get_fields()
        if self.instance is not None:
            fields["sku"].read_only = True
            fields["stock"].read_only = True
        return fields

    def validate_sku(self, value: str) -> str:
        normalized = value.strip().upper()
        if not normalized:
            raise serializers.ValidationError("SKU cannot be blank.")
        workspace = get_user_workspace(self.context["request"].user)
        if Product.objects.filter(workspace=workspace, sku=normalized).exists():
            raise serializers.ValidationError("A product with this SKU already exists.")
        return normalized

    def validate_category_id(self, value: Category) -> Category:
        if value.workspace_id != get_user_workspace(self.context["request"].user).id:
            # Same message as an unknown ID, so other stores' categories are not revealed.
            raise serializers.ValidationError(f'Invalid pk "{value.pk}" - object does not exist.')
        return value

    def validate_barcode(self, value: str) -> str:
        normalized = value.strip()
        if normalized:
            workspace = get_user_workspace(self.context["request"].user)
            qs = Product.objects.filter(workspace=workspace, barcode=normalized)
            if self.instance is not None:
                qs = qs.exclude(pk=cast(Product, self.instance).pk)
            if qs.exists():
                raise serializers.ValidationError("A product with this barcode already exists.")
        return normalized

    @extend_schema_field(ImageSerializer(many=True))
    def get_images(self, product: Product) -> list[dict]:
        return product_image_links(product)

    def check_images(self, images: list[UploadedImage]) -> None:
        workspace = get_user_workspace(self.context["request"].user)
        own = UploadedImage.objects.for_products(workspace)
        if own.filter(pk__in=[image.pk for image in images]).count() != len(images):
            raise serializers.ValidationError("Upload this picture again.")

    def validate_cover_image_id(self, value: UploadedImage | None) -> UploadedImage | None:
        if value:
            self.check_images([value])
        return value

    def validate_image_ids(self, value: list[UploadedImage]) -> list[UploadedImage]:
        images = list(dict.fromkeys(value))
        self.check_images(images)
        return images

    def validate(self, attrs: dict) -> dict:
        if self.instance is not None and "stock" in self.initial_data:
            raise serializers.ValidationError(
                {"stock": "Direct stock edits are not allowed; use /api/inventory/stock-movements/."}
            )
        return attrs

    def create(self, validated_data: dict) -> Product:
        request = self.context.get("request")
        user = request.user if request and request.user.is_authenticated else None
        images = self.pop_images(validated_data)
        with transaction.atomic():
            product = super().create(validated_data)
            product.set_images(**images)
            StockMovement.objects.record_initial(product, user, "Initial catalog stock")
        return product

    @transaction.atomic
    def update(self, instance: Product, validated_data: dict) -> Product:
        images = self.pop_images(validated_data)
        # Read again and locked, so saving can't undo a sale made in the meantime.
        instance.refresh_from_db(from_queryset=Product.objects.select_for_update())
        product = super().update(instance, validated_data)
        product.set_images(**images)
        return product

    @staticmethod
    def pop_images(validated_data: dict) -> dict:
        return {
            name: validated_data.pop(name)
            for name in ("cover_image", "images")
            if name in validated_data
        }


class StockMovementCreateSerializer(serializers.Serializer):
    """Records a stock change made by hand.

    Receiving and restock add `quantity`. A correction either sets `new_stock` or changes the
    stock by `quantity_delta`, and needs a reason.
    """

    sku = serializers.CharField(max_length=32)
    movement_type = serializers.ChoiceField(
        choices=[
            StockMovement.MovementType.RECEIVING,
            StockMovement.MovementType.RESTOCK,
            StockMovement.MovementType.CORRECTION,
        ]
    )
    quantity = serializers.IntegerField(
        min_value=1, max_value=MAX_UNITS, required=False, allow_null=True
    )
    new_stock = serializers.IntegerField(
        min_value=0, max_value=MAX_UNITS, required=False, allow_null=True
    )
    quantity_delta = serializers.IntegerField(
        min_value=-MAX_UNITS, max_value=MAX_UNITS, required=False, allow_null=True
    )
    reason = serializers.CharField(max_length=255, required=False, allow_blank=True, default="")
    reference = serializers.CharField(max_length=64, required=False, allow_blank=True, default="")

    def validate_sku(self, value: str) -> str:
        return value.upper()

    def validate(self, attrs: dict) -> dict:
        """Reduce the three ways of giving an amount to `delta` or `new_stock`."""
        quantity = attrs.pop("quantity", None)
        delta = attrs.pop("quantity_delta", None)
        if attrs["movement_type"] != StockMovement.MovementType.CORRECTION:
            if quantity is None:
                raise serializers.ValidationError({"quantity": "Enter how many units to add."})
            attrs.pop("new_stock", None)
            return {**attrs, "delta": quantity}
        if attrs.get("new_stock") is None and delta is None:
            raise serializers.ValidationError(
                {"new_stock": "Enter the counted stock or the difference."}
            )
        if not attrs["reason"]:
            raise serializers.ValidationError({"reason": "Enter a reason for the correction."})
        return {**attrs, "delta": delta}

    def create(self, validated_data: dict) -> StockMovement:
        user = self.context["request"].user
        return StockMovement.objects.adjust(get_user_workspace(user), user=user, **validated_data)


class StockMovementSerializer(serializers.ModelSerializer):
    """Read serializer for persisted stock movement audit entries."""

    sku = serializers.CharField(source="product.sku", read_only=True)
    product_name = serializers.CharField(source="product.name", read_only=True)
    performed_by_username = serializers.CharField(
        source="performed_by.username",
        read_only=True,
        default=None,
    )

    class Meta:
        model = StockMovement
        fields = [
            "id",
            "sku",
            "product_name",
            "movement_type",
            "quantity_delta",
            "stock_before",
            "stock_after",
            "reason",
            "reference",
            "performed_by_username",
            "created_at",
        ]


class DailyStockSerializer(serializers.Serializer):
    """Units added and removed on one day."""

    date = serializers.DateField()
    units_in = serializers.IntegerField()
    units_out = serializers.IntegerField()


class BestSellerSerializer(serializers.Serializer):
    """A product and how many units of it were sold."""

    product_id = serializers.IntegerField()
    name = serializers.CharField()
    units_sold = serializers.IntegerField()


class InventoryAlertCountsSerializer(serializers.Serializer):
    """Aggregate active inventory status counts."""

    total_active = serializers.IntegerField()
    in_stock = serializers.IntegerField()
    low_stock = serializers.IntegerField()
    sold_out = serializers.IntegerField()


class InventoryAlertsResponseSerializer(serializers.Serializer):
    """OpenAPI schema serializer for the inventory alerts endpoint."""

    counts = InventoryAlertCountsSerializer()
    sold_out_products = ProductSerializer(many=True)
    low_stock_products = ProductSerializer(many=True)
