"""Reconciliation API views backed by live database metrics."""

from decimal import Decimal

from django.db.models import F, Sum
from django.utils import timezone
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.accounts.models import WorkspaceMembership
from apps.accounts.permissions import require_workspace_roles
from apps.inventory.models import Product
from apps.inventory.serializers import ProductSerializer
from apps.sales.models import Sale


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def reconciliation_summary_view(request):
    """Return real-time daily sales and inventory valuation summary for the user's workspace."""
    workspace = require_workspace_roles(
        request.user, (WorkspaceMembership.ROLE_OWNER, WorkspaceMembership.ROLE_MANAGER)
    ).workspace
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
