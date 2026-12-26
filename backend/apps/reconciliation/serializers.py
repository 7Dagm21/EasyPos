"""Serializers for EasyPOS reconciliation endpoints."""

from decimal import Decimal

from rest_framework import serializers

from apps.reconciliation.models import CashierShift


class ReconciliationSummarySerializer(serializers.Serializer):
    """Daily sales and inventory valuation summary schema."""

    date = serializers.DateField()
    sku_count = serializers.IntegerField()
    total_units = serializers.IntegerField()
    inventory_value = serializers.FloatField()
    today_sales_count = serializers.IntegerField()
    today_revenue = serializers.FloatField()
    currency = serializers.CharField()


class DailySalesSerializer(serializers.Serializer):
    """Sales and money taken on one day, in total and by payment method."""

    date = serializers.DateField()
    sales_count = serializers.IntegerField()
    revenue = serializers.FloatField()
    cash = serializers.FloatField()
    card = serializers.FloatField()
    mobile = serializers.FloatField()


class OpenShiftSerializer(serializers.ModelSerializer):
    opening_float = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=Decimal("0"))

    class Meta:
        model = CashierShift
        fields = ["opening_float"]


class CloseShiftSerializer(serializers.ModelSerializer):
    counted_cash = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal("0"))

    class Meta:
        model = CashierShift
        fields = ["counted_cash", "notes"]


class CashierShiftSerializer(serializers.ModelSerializer):
    """A shift. The expected cash is null until the cashier has counted the drawer."""

    cashier_username = serializers.CharField(source="cashier.username", read_only=True)
    sales_count = serializers.IntegerField(read_only=True)
    variance = serializers.DecimalField(
        max_digits=12, decimal_places=2, coerce_to_string=False, read_only=True, allow_null=True
    )

    class Meta:
        model = CashierShift
        fields = [
            "id",
            "cashier_username",
            "opened_at",
            "closed_at",
            "sales_count",
            "opening_float",
            "expected_cash",
            "counted_cash",
            "variance",
            "notes",
        ]
        extra_kwargs = {
            name: {"coerce_to_string": False}
            for name in ("opening_float", "expected_cash", "counted_cash")
        }
