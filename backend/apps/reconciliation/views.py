"""Reconciliation API views backed by live database metrics."""

from decimal import Decimal

from django.db.models import F, Sum
from django.utils import timezone
from drf_spectacular.utils import extend_schema
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.accounts.permissions import IsWorkspaceManager, get_user_workspace
from apps.inventory.models import Product
from apps.inventory.serializers import ProductSerializer
from apps.reconciliation.serializers import DailySalesSerializer, ReconciliationSummarySerializer
from apps.sales.models import Sale


class ReconciliationViewSet(viewsets.ViewSet):
    """Sales totals and stock value of the store, for owners and managers."""

    permission_classes = [IsAuthenticated, IsWorkspaceManager]
    CHART_DAYS = 14

    @extend_schema(responses=ReconciliationSummarySerializer)
    @action(detail=False)
    def summary(self, request):
        """Today's sales and the value of the stock."""
        workspace = get_user_workspace(request.user)
        active_products = Product.objects.select_related("category").filter(
            workspace=workspace, is_active=True
        )
        sku_count = active_products.count()
        total_units = active_products.aggregate(total=Sum("stock"))["total"] or 0

        inventory_value = sum(
            (product.unit_price * product.stock for product in active_products),
            Decimal("0.00"),
        )
        low_stock = active_products.filter(stock__lte=F("low_stock_threshold"))

        today = timezone.localdate()
        today_sales = Sale.objects.filter(workspace=workspace, created_at__date=today)
        today_sales_count = today_sales.count()
        today_revenue = today_sales.aggregate(total=Sum("total"))["total"] or Decimal("0.00")

        return Response(
            {
                "date": today.isoformat(),
                "sku_count": sku_count,
                "total_units": total_units,
                "inventory_value": float(inventory_value.quantize(Decimal("0.01"))),
                "today_sales_count": today_sales_count,
                "today_revenue": float(today_revenue.quantize(Decimal("0.01"))),
                "low_stock_products": ProductSerializer(low_stock, many=True).data,
                "currency": "ETB",
            }
        )

    @extend_schema(responses=DailySalesSerializer(many=True))
    @action(detail=False)
    def daily(self, request):
        """Sales and money taken on each of the last 14 days."""
        totals = Sale.objects.daily_totals(get_user_workspace(request.user), days=self.CHART_DAYS)
        return Response(DailySalesSerializer(totals, many=True).data)
