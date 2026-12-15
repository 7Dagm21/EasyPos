"""Serializers for EasyPOS inventory products."""

from decimal import Decimal

from rest_framework import serializers

from apps.inventory.models import Product


class ProductSerializer(serializers.ModelSerializer):
    """Serializer for creating, updating, and listing products."""

    unit_price = serializers.DecimalField(
        max_digits=10,
        decimal_places=2,
        min_value=Decimal("0.01"),
        coerce_to_string=False,
    )

    class Meta:
        model = Product
        fields = [
            "id",
            "sku",
            "name",
            "category",
            "unit_price",
            "stock",
            "low_stock_threshold",
            "is_active",
            "updated_at",
        ]
        read_only_fields = ["id", "updated_at"]

    def validate_sku(self, value: str) -> str:
        normalized = value.strip().upper()
        if not normalized:
            raise serializers.ValidationError("SKU cannot be blank.")
        return normalized
