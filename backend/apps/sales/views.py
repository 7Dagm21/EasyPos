"""Sales API views."""

from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from apps.sales.checkout import process_sale
from apps.seed_loader import load_seed_data


@api_view(["POST"])
@permission_classes([AllowAny])
def checkout_view(request):
    """Process a POS cart checkout request."""
    items = request.data.get("items", [])
    seed = load_seed_data()
    try:
        receipt = process_sale(seed.get("products", []), items)
    except (ValueError, TypeError) as exc:
        return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
    return Response(receipt, status=status.HTTP_200_OK)
