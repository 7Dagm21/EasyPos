"""Serializers for EasyPOS reconciliation endpoints."""

from rest_framework import serializers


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
