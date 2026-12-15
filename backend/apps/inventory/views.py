"""Inventory API views."""

from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from apps.inventory.catalog import list_products
from apps.seed_loader import load_seed_data


@api_view(["GET"])
@permission_classes([AllowAny])
def product_list_view(request):
    """Return the sorted list of catalog products."""
    seed = load_seed_data()
    products = list_products(seed.get("products", []))
    return Response({"products": products})
