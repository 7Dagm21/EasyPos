"""Inventory API views."""

from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.inventory.models import Product
from apps.inventory.serializers import ProductSerializer


@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated])
def product_list_create_view(request):
    """List active products (with optional ?search=) or create a new product."""
    if request.method == "GET":
        queryset = Product.objects.filter(is_active=True)
        search = request.query_params.get("search", "").strip()
        if search:
            queryset = queryset.filter(
                Q(sku__icontains=search) | Q(name__icontains=search) | Q(category__icontains=search)
            )
        serializer = ProductSerializer(queryset, many=True)
        return Response({"products": serializer.data}, status=status.HTTP_200_OK)

    serializer = ProductSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    product = serializer.save()
    return Response(ProductSerializer(product).data, status=status.HTTP_201_CREATED)


@api_view(["GET", "PATCH"])
@permission_classes([IsAuthenticated])
def product_detail_view(request, sku: str):
    """Retrieve or partially update a product by SKU."""
    product = get_object_or_404(Product, sku=sku.strip().upper(), is_active=True)
    if request.method == "GET":
        return Response(ProductSerializer(product).data, status=status.HTTP_200_OK)

    serializer = ProductSerializer(product, data=request.data, partial=True)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response(serializer.data, status=status.HTTP_200_OK)
