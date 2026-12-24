"""Serializers for EasyPOS sales checkout and receipts."""

from rest_framework import serializers

from apps.sales.models import Sale, SaleItem


class CheckoutItemInputSerializer(serializers.Serializer):
    """Validates a single requested cart item for checkout."""

    sku = serializers.CharField(max_length=32)
    quantity = serializers.IntegerField(min_value=1)


class CheckoutSerializer(serializers.Serializer):
    """Validates a POS checkout submission."""

    items = CheckoutItemInputSerializer(many=True, allow_empty=False)
    payment_method = serializers.ChoiceField(
        choices=[Sale.PAYMENT_CASH, Sale.PAYMENT_CARD, Sale.PAYMENT_MOBILE],
        default=Sale.PAYMENT_CASH,
    )
    customer_name = serializers.CharField(max_length=100, allow_blank=True, default="")

    def validate_items(self, items) -> dict[str, int]:
        """Units per SKU, so a product listed twice is checked against its stock once."""
        quantities: dict[str, int] = {}
        for item in items:
            sku = item["sku"].upper()
            quantities[sku] = quantities.get(sku, 0) + item["quantity"]
        return quantities


class SaleItemSerializer(serializers.ModelSerializer):
    """Serializes persisted receipt line items."""

    name = serializers.CharField(source="product_name", read_only=True)
    unit_price = serializers.DecimalField(max_digits=10, decimal_places=2, coerce_to_string=False)
    subtotal = serializers.DecimalField(max_digits=12, decimal_places=2, coerce_to_string=False)

    class Meta:
        model = SaleItem
        fields = ["sku", "name", "quantity", "unit_price", "subtotal"]


class SaleSerializer(serializers.ModelSerializer):
    """Serializes a persisted Sale receipt."""

    cashier_username = serializers.CharField(source="cashier.username", read_only=True)
    total = serializers.DecimalField(max_digits=12, decimal_places=2, coerce_to_string=False)
    items = SaleItemSerializer(many=True, read_only=True)

    class Meta:
        model = Sale
        fields = [
            "id",
            "receipt_number",
            "cashier_username",
            "customer_name",
            "payment_method",
            "total",
            "currency",
            "items",
            "created_at",
        ]
