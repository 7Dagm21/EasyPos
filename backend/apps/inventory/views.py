"""DRF ViewSets and API views for EasyPOS catalog and inventory."""

from django.db.models import Count, F, ProtectedError, Q
from django.shortcuts import get_object_or_404
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import mixins, status, viewsets
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import WorkspaceMembership
from apps.accounts.permissions import get_user_workspace, require_workspace_roles
from apps.inventory.models import Category, Product, StockMovement
from apps.inventory.serializers import (
    CategorySerializer,
    InventoryAlertsResponseSerializer,
    ProductSerializer,
    StockMovementCreateSerializer,
    StockMovementSerializer,
)


class CategoryViewSet(viewsets.ModelViewSet):
    """Manage product categories with active product and low-stock counts."""

    serializer_class = CategorySerializer
    permission_classes = [IsAuthenticated]

    def create(self, request, *args, **kwargs):
        require_workspace_roles(request.user, ("owner", "manager"))
        return super().create(request, *args, **kwargs)

    def get_queryset(self):
        return Category.objects.annotate(
            product_count=Count("products", filter=Q(products__is_active=True), distinct=True),
            low_stock_count=Count(
                "products",
                filter=Q(
                    products__is_active=True,
                    products__stock__lte=F("products__low_stock_threshold"),
                ),
                distinct=True,
            ),
        ).order_by("name")

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        try:
            self.perform_destroy(instance)
        except ProtectedError:
            return Response(
                {"detail": f"Cannot delete category '{instance.name}' because products are assigned to it."},
                status=status.HTTP_409_CONFLICT,
            )
        return Response(status=status.HTTP_204_NO_CONTENT)


class ProductViewSet(viewsets.ModelViewSet):
    """CRUD and search endpoints for catalog products keyed by SKU."""

    serializer_class = ProductSerializer
    permission_classes = [IsAuthenticated]
    lookup_field = "sku"
    lookup_value_regex = "[^/]+"

    def create(self, request, *args, **kwargs):
        require_workspace_roles(request.user, ("owner", "manager"))
        return super().create(request, *args, **kwargs)

    def get_queryset(self):
        workspace = get_user_workspace(self.request.user)
        queryset = Product.objects.select_related("category").filter(workspace=workspace)
        if self.action == "list":
            include_inactive = self.request.query_params.get("include_inactive", "").lower() in (
                "1",
                "true",
                "yes",
            )
            if not include_inactive:
                queryset = queryset.filter(is_active=True)

            search = self.request.query_params.get("search", "").strip()
            if search:
                queryset = queryset.filter(
                    Q(sku__icontains=search)
                    | Q(barcode__icontains=search)
                    | Q(name__icontains=search)
                    | Q(category__name__icontains=search)
                )

            category = self.request.query_params.get("category", "").strip()
            if category:
                if category.isdigit():
                    queryset = queryset.filter(category_id=int(category))
                else:
                    queryset = queryset.filter(
                        Q(category__slug=category.lower()) | Q(category__name__iexact=category)
                    )

            stock_status = self.request.query_params.get("stock_status", "").strip().lower()
            if stock_status == "sold_out":
                queryset = queryset.filter(stock=0)
            elif stock_status == "low_stock":
                queryset = queryset.filter(stock__gt=0, stock__lte=F("low_stock_threshold"))
            elif stock_status == "in_stock":
                queryset = queryset.filter(stock__gt=F("low_stock_threshold"))

        return queryset.order_by("sku")

    def get_object(self):
        sku = self.kwargs[self.lookup_field].strip().upper()
        obj = get_object_or_404(self.get_queryset(), sku=sku)
        self.check_object_permissions(self.request, obj)
        return obj

    @extend_schema(
        parameters=[
            OpenApiParameter("search", OpenApiTypes.STR, OpenApiParameter.QUERY, description="Filter by SKU, barcode, name, or category"),
            OpenApiParameter("category", OpenApiTypes.STR, OpenApiParameter.QUERY, description="Filter by category ID, slug, or name"),
            OpenApiParameter(
                "stock_status",
                OpenApiTypes.STR,
                OpenApiParameter.QUERY,
                enum=["in_stock", "low_stock", "sold_out"],
                description="Filter by availability status",
            ),
            OpenApiParameter("include_inactive", OpenApiTypes.BOOL, OpenApiParameter.QUERY, description="Include archived products"),
        ]
    )
    def list(self, request, *args, **kwargs):
        return super().list(request, *args, **kwargs)

    def perform_create(self, serializer):
        membership = require_workspace_roles(
            self.request.user,
            (WorkspaceMembership.ROLE_OWNER, WorkspaceMembership.ROLE_MANAGER),
        )
        serializer.save(workspace=membership.workspace)

    def perform_update(self, serializer):
        require_workspace_roles(
            self.request.user,
            (WorkspaceMembership.ROLE_OWNER, WorkspaceMembership.ROLE_MANAGER),
        )
        serializer.save()

    def perform_destroy(self, instance: Product) -> None:
        require_workspace_roles(
            self.request.user,
            (WorkspaceMembership.ROLE_OWNER, WorkspaceMembership.ROLE_MANAGER),
        )
        instance.is_active = False
        instance.save(update_fields=["is_active", "updated_at"])


class StockMovementViewSet(
    mixins.ListModelMixin,
    mixins.CreateModelMixin,
    mixins.RetrieveModelMixin,
    viewsets.GenericViewSet,
):
    """List stock history and record atomic receiving, restock, or correction movements."""

    permission_classes = [IsAuthenticated]

    def create(self, request, *args, **kwargs):
        require_workspace_roles(request.user, ("owner", "manager"))
        return super().create(request, *args, **kwargs)

    def get_queryset(self):
        queryset = StockMovement.objects.select_related("product", "performed_by")
        sku = self.request.query_params.get("sku", "").strip().upper()
        if sku:
            queryset = queryset.filter(product__sku=sku)
        movement_type = self.request.query_params.get("movement_type", "").strip().lower()
        if movement_type:
            queryset = queryset.filter(movement_type=movement_type)
        return queryset

    def get_serializer_class(self):
        if self.action == "create":
            return StockMovementCreateSerializer
        return StockMovementSerializer

    @extend_schema(
        parameters=[
            OpenApiParameter("sku", OpenApiTypes.STR, OpenApiParameter.QUERY, description="Filter movements by exact SKU"),
            OpenApiParameter(
                "movement_type",
                OpenApiTypes.STR,
                OpenApiParameter.QUERY,
                enum=["initial", "receiving", "restock", "correction", "sale"],
                description="Filter by movement type",
            ),
        ]
    )
    def list(self, request, *args, **kwargs):
        return super().list(request, *args, **kwargs)

    @extend_schema(
        request=StockMovementCreateSerializer,
        responses={201: StockMovementSerializer},
    )
    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        movement = serializer.save()
        output = StockMovementSerializer(movement)
        return Response(output.data, status=status.HTTP_201_CREATED)


class InventoryAlertsView(APIView):
    """Return active stock status summary counts and sold-out / low-stock product lists."""

    permission_classes = [IsAuthenticated]

    @extend_schema(responses=InventoryAlertsResponseSerializer)
    def get(self, request):
        active_products = Product.objects.select_related("category").filter(is_active=True)
        sold_out_qs = active_products.filter(stock=0).order_by("sku")
        low_stock_qs = active_products.filter(
            stock__gt=0,
            stock__lte=F("low_stock_threshold"),
        ).order_by("stock", "sku")
        in_stock_count = active_products.filter(stock__gt=F("low_stock_threshold")).count()
        sold_out_products = list(sold_out_qs)
        low_stock_products = list(low_stock_qs)

        return Response(
            {
                "counts": {
                    "total_active": in_stock_count + len(low_stock_products) + len(sold_out_products),
                    "in_stock": in_stock_count,
                    "low_stock": len(low_stock_products),
                    "sold_out": len(sold_out_products),
                },
                "sold_out_products": ProductSerializer(sold_out_products, many=True).data,
                "low_stock_products": ProductSerializer(low_stock_products, many=True).data,
            },
            status=status.HTTP_200_OK,
        )
