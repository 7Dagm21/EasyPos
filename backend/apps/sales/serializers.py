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


class DateRangeSerializer(serializers.Serializer):
    """Validates the days a list or report covers."""

    date_from = serializers.DateField(required=False, help_text="First day, included")
    date_to = serializers.DateField(required=False, help_text="Last day, included")

    def validate(self, attrs):
        first, last = attrs.get("date_from"), attrs.get("date_to")
        if first and last and first > last:
            raise serializers.ValidationError(
                {"date_to": "The last day can't be before the first day."}
            )
        return attrs


class SaleFilterSerializer(DateRangeSerializer):
    """Validates the query parameters of the receipt list."""

    search = serializers.CharField(
        required=False, allow_blank=True, help_text="Receipt number, customer, or cashier"
    )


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

    store_name = serializers.CharField(source="workspace.name", read_only=True)
    cashier_username = serializers.CharField(source="cashier.username", read_only=True)
    total = serializers.DecimalField(max_digits=12, decimal_places=2, coerce_to_string=False)
    items = SaleItemSerializer(many=True, read_only=True)

    class Meta:
        model = Sale
        fields = [
            "id",
            "receipt_number",
            "store_name",
            "cashier_username",
            "customer_name",
            "payment_method",
            "total",
            "currency",
            "items",
            "created_at",
        ]


class SaleExportSerializer(serializers.ModelSerializer):
    """One row of the CSV file. The field names become the column titles."""

    date = serializers.DateTimeField(source="created_at", format="%Y-%m-%d %H:%M")
    cashier = serializers.CharField(source="cashier.username")
    customer = serializers.CharField(source="customer_name")
    payment = serializers.CharField(source="get_payment_method_display")
    items = serializers.SerializerMethodField()

    class Meta:
        model = Sale
        fields = [
            "receipt_number",
            "date",
            "cashier",
            "customer",
            "payment",
            "items",
            "total",
            "currency",
        ]

    def get_items(self, sale) -> str:
        return "; ".join(f"{item.quantity} x {item.product_name}" for item in sale.items.all())

    def to_representation(self, instance):
        row = super().to_representation(instance)
        # Spreadsheets run text that starts like a formula, and anyone can type a customer name.
        return {
            field: f"'{value}" if value.startswith(("=", "+", "-", "@")) else value
            for field, value in row.items()
        }
