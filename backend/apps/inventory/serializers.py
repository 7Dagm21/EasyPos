"""Serializers for EasyPOS product categories, catalog products, and stock movements."""

from decimal import Decimal
from typing import cast

from django.db import transaction
from rest_framework import serializers

from apps.accounts.permissions import get_user_workspace
from apps.inventory.models import Category, Product, StockMovement
from apps.inventory.services import apply_stock_adjustment, get_stock_status_label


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


class ProductSerializer(serializers.ModelSerializer):
    """Serializer for creating, updating, and listing catalog products."""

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
    stock = serializers.IntegerField(min_value=0, default=0)
    stock_status = serializers.CharField(read_only=True)
    stock_status_label = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = [
            "id",
            "sku",
            "barcode",
            "name",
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

    def get_stock_status_label(self, obj: Product) -> str:
        return get_stock_status_label(obj.stock_status)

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

    def validate(self, attrs: dict) -> dict:
        if self.instance is not None and "stock" in self.initial_data:
            raise serializers.ValidationError(
                {"stock": "Direct stock edits are not allowed; use /api/inventory/stock-movements/."}
            )
        return attrs

    def create(self, validated_data: dict) -> Product:
        request = self.context.get("request")
        user = request.user if request and request.user.is_authenticated else None
        with transaction.atomic():
            product = super().create(validated_data)
            if product.stock > 0:
                StockMovement.objects.create(
                    product=product,
                    movement_type=StockMovement.MovementType.INITIAL,
                    quantity_delta=product.stock,
                    stock_before=0,
                    stock_after=product.stock,
                    reason="Initial catalog stock",
                    performed_by=user,
                )
        return product


class StockMovementCreateSerializer(serializers.Serializer):
    """Validates and executes an atomic stock adjustment."""

    sku = serializers.CharField(max_length=32)
    movement_type = serializers.ChoiceField(
        choices=[
            StockMovement.MovementType.RECEIVING,
            StockMovement.MovementType.RESTOCK,
            StockMovement.MovementType.CORRECTION,
        ]
    )
    quantity = serializers.IntegerField(min_value=1, required=False, allow_null=True)
    new_stock = serializers.IntegerField(min_value=0, required=False, allow_null=True)
    quantity_delta = serializers.IntegerField(required=False, allow_null=True)
    reason = serializers.CharField(max_length=255, required=False, allow_blank=True, default="")
    reference = serializers.CharField(max_length=64, required=False, allow_blank=True, default="")

    def create(self, validated_data: dict) -> StockMovement:
        user = self.context["request"].user
        return apply_stock_adjustment(
            workspace=get_user_workspace(user),
            sku=validated_data["sku"],
            movement_type=validated_data["movement_type"],
            user=user,
            quantity=validated_data.get("quantity"),
            new_stock=validated_data.get("new_stock"),
            quantity_delta=validated_data.get("quantity_delta"),
            reason=validated_data.get("reason", ""),
            reference=validated_data.get("reference", ""),
        )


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
