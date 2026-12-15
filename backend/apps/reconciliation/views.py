"""Reconciliation API views."""

from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from apps.seed_loader import load_seed_data


@api_view(["GET"])
@permission_classes([AllowAny])
def reconciliation_summary_view(request):
    """Return a basic inventory valuation summary for daily reconciliation."""
    seed = load_seed_data()
    products = seed.get("products", [])
    total_units = sum(int(p.get("stock", 0)) for p in products)
    total_value = round(sum(int(p.get("stock", 0)) * float(p.get("unit_price", 0)) for p in products), 2)
    return Response(
        {
            "sku_count": len(products),
            "total_units": total_units,
            "inventory_value": total_value,
            "currency": "ETB",
        }
    )
