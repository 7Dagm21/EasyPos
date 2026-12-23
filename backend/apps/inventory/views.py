"""Inventory API views scoped to the authenticated user's private workspace."""

from django.db import IntegrityError
from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.accounts.models import WorkspaceMembership
from apps.accounts.permissions import get_user_workspace, require_workspace_roles
from apps.inventory.models import Product
from apps.inventory.serializers import ProductSerializer


@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated])
def product_list_create_view(request):
    """List active products in the user's workspace or create a new workspace product."""
    workspace = get_user_workspace(request.user)

    if request.method == "GET":
        queryset = Product.objects.filter(workspace=workspace, is_active=True)
        search = request.query_params.get("search", "").strip()
        if search:
            queryset = queryset.filter(
                Q(sku__icontains=search) | Q(name__icontains=search) | Q(category__icontains=search)
            )
        serializer = ProductSerializer(queryset, many=True)
        return Response({"products": serializer.data}, status=status.HTTP_200_OK)

    require_workspace_roles(
        request.user, (WorkspaceMembership.ROLE_OWNER, WorkspaceMembership.ROLE_MANAGER)
    )
    serializer = ProductSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    try:
        product = serializer.save(workspace=workspace)
    except IntegrityError:
        return Response(
            {"sku": ["A product with this SKU already exists in your workspace."]},
            status=status.HTTP_400_BAD_REQUEST,
        )
    return Response(ProductSerializer(product).data, status=status.HTTP_201_CREATED)


@api_view(["GET", "PATCH"])
@permission_classes([IsAuthenticated])
def product_detail_view(request, sku: str):
    """Retrieve or partially update a product by SKU within the user's workspace."""
    workspace = get_user_workspace(request.user)
    product = get_object_or_404(
        Product, workspace=workspace, sku=sku.strip().upper(), is_active=True
    )
    if request.method == "GET":
        return Response(ProductSerializer(product).data, status=status.HTTP_200_OK)

    require_workspace_roles(
        request.user, (WorkspaceMembership.ROLE_OWNER, WorkspaceMembership.ROLE_MANAGER)
    )
    serializer = ProductSerializer(product, data=request.data, partial=True)
    serializer.is_valid(raise_exception=True)
    try:
        serializer.save()
    except IntegrityError:
        return Response(
            {"sku": ["A product with this SKU already exists in your workspace."]},
            status=status.HTTP_400_BAD_REQUEST,
        )
    return Response(serializer.data, status=status.HTTP_200_OK)
