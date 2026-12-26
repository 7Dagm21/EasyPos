"""Serializers for EasyPOS reconciliation endpoints."""

from decimal import ROUND_HALF_UP, Decimal

from rest_framework import serializers

from apps.reconciliation.models import CashierShift
from apps.sales.serializers import DateRangeSerializer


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


class ReportFilterSerializer(DateRangeSerializer):
    """Validates the days of a report. Both are needed, and they span at most a year."""

    MAX_DAYS = 366

    date_from = serializers.DateField(help_text="First day, included")
    date_to = serializers.DateField(help_text="Last day, included")

    def validate(self, attrs):
        attrs = super().validate(attrs)
        if (attrs["date_to"] - attrs["date_from"]).days >= self.MAX_DAYS:
            raise serializers.ValidationError({"date_from": "Choose at most one year."})
        return attrs


class ReportBestSellerSerializer(serializers.Serializer):
    """A product with the units sold and the money they brought in."""

    product_id = serializers.IntegerField()
    name = serializers.CharField()
    units_sold = serializers.IntegerField()
    revenue = serializers.FloatField()


class SalesReportSerializer(serializers.Serializer):
    """Sales over a range of days."""

    date_from = serializers.DateField()
    date_to = serializers.DateField()
    sales_count = serializers.IntegerField()
    revenue = serializers.FloatField()
    average_sale = serializers.DecimalField(
        max_digits=12, decimal_places=2, coerce_to_string=False, rounding=ROUND_HALF_UP
    )
    days = DailySalesSerializer(many=True)
    best_sellers = ReportBestSellerSerializer(many=True)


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
