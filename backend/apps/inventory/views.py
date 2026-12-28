"""DRF ViewSets for EasyPOS catalog and inventory."""

from datetime import timedelta

from django.db.models import Count, F, Q, RestrictedError
from django.shortcuts import get_object_or_404
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from apps.accounts.permissions import IsWorkspaceManagerOrReadOnly, get_user_workspace
from apps.inventory.models import Category, Product, StockMovement
from apps.inventory.serializers import (
    BestSellerSerializer,
    CatalogFiltersSerializer,
    CatalogProductDetailsSerializer,
    CatalogProductSerializer,
    CategorySerializer,
    DailyStockSerializer,
    InventoryAlertsResponseSerializer,
    ProductSerializer,
    StockMovementCreateSerializer,
    StockMovementSerializer,
)


class CategoryViewSet(viewsets.ModelViewSet):
    """Manage product categories with active product and low-stock counts."""

    serializer_class = CategorySerializer
    permission_classes = [IsAuthenticated, IsWorkspaceManagerOrReadOnly]

    def get_queryset(self):
        workspace = get_user_workspace(self.request.user)
        return Category.objects.filter(workspace=workspace).annotate(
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

    def perform_create(self, serializer):
        serializer.save(workspace=get_user_workspace(self.request.user))

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        try:
            self.perform_destroy(instance)
        except RestrictedError:
            return Response(
                {
                    "detail": f"Can't delete {instance.name} because products use it. "
                    "Archived products count too."
                },
                status=status.HTTP_409_CONFLICT,
            )
        return Response(status=status.HTTP_204_NO_CONTENT)


class ProductViewSet(viewsets.ModelViewSet):
    """CRUD and search endpoints for catalog products keyed by SKU."""

    serializer_class = ProductSerializer
    permission_classes = [IsAuthenticated, IsWorkspaceManagerOrReadOnly]
    lookup_field = "sku"
    lookup_value_regex = "[^/]+"

    def get_queryset(self):
        workspace = get_user_workspace(self.request.user)
        queryset = Product.objects.with_details().filter(workspace=workspace)
        if self.action == "list":
            include_inactive = self.request.query_params.get("include_inactive", "").lower() in (
                "1",
                "true",
                "yes",
            )
            if not include_inactive:
                queryset = queryset.active()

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
            if stock_status in Product.StockStatus.values:
                queryset = queryset.with_stock_status(stock_status)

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
        serializer.save(workspace=get_user_workspace(self.request.user))

    def perform_destroy(self, instance: Product) -> None:
        instance.is_active = False
        instance.save(update_fields=["is_active", "updated_at"])


class CatalogPagination(PageNumberPagination):
    page_size = 24


class CatalogViewSet(viewsets.ReadOnlyModelViewSet):
    """Every store's products on sale, for anyone, without signing in."""

    permission_classes = [AllowAny]
    authentication_classes = []  # So an expired token doesn't turn a visitor away.
    pagination_class = CatalogPagination
    SORTS = {
        "newest": "-created_at",
        "oldest": "created_at",
        "updated": "-updated_at",
        "price_low": "unit_price",
        "price_high": "-unit_price",
        "name": "name",
    }
    ADDED_DAYS = ("1", "7", "30")
    lookup_value_regex = r"\d+"

    def get_serializer_class(self):
        if self.action == "retrieve":
            return CatalogProductDetailsSerializer
        return CatalogProductSerializer

    def get_queryset(self):
        queryset = Product.objects.public().with_details().select_related("workspace")
        if self.action != "list":
            return queryset
        search = self.request.query_params.get("search", "").strip()
        if search:
            queryset = queryset.filter(
                Q(name__icontains=search)
                | Q(category__name__icontains=search)
                | Q(workspace__name__icontains=search)
            )
        category = self.request.query_params.get("category", "").strip()
        if category:
            queryset = queryset.filter(category__name__iexact=category)
        added = self.request.query_params.get("added", "")
        if added in self.ADDED_DAYS:
            first_day = timezone.localdate() - timedelta(days=int(added) - 1)
            queryset = queryset.filter(created_at__date__gte=first_day)
        sort = self.SORTS.get(self.request.query_params.get("sort", ""), self.SORTS["newest"])
        # Then by ID, so products with the same price keep their place from page to page.
        return self.in_chosen_store(queryset).order_by(sort, "-id")

    def in_chosen_store(self, queryset):
        store = self.request.query_params.get("store", "").strip()
        if not store:
            return queryset
        return queryset.filter(workspace_id=int(store)) if store.isdecimal() else queryset.none()

    @extend_schema(
        parameters=[
            OpenApiParameter("search", OpenApiTypes.STR, OpenApiParameter.QUERY, description="Filter by product, category, or store name"),
            OpenApiParameter("store", OpenApiTypes.INT, OpenApiParameter.QUERY, description="Only this store's products"),
            OpenApiParameter("category", OpenApiTypes.STR, OpenApiParameter.QUERY, description="Filter by category name"),
            OpenApiParameter("added", OpenApiTypes.STR, OpenApiParameter.QUERY, enum=ADDED_DAYS, description="Only products added in the last days, including today"),
            OpenApiParameter("sort", OpenApiTypes.STR, OpenApiParameter.QUERY, enum=list(SORTS), description="Order of the products, newest first by default"),
        ]
    )
    def list(self, request, *args, **kwargs):
        return super().list(request, *args, **kwargs)

    @extend_schema(
        responses=CatalogFiltersSerializer,
        parameters=[
            OpenApiParameter("store", OpenApiTypes.INT, OpenApiParameter.QUERY, description="Only this store's categories"),
        ],
    )
    @action(detail=False, pagination_class=None)
    def filters(self, request):
        """The categories of the products on sale."""
        products = self.in_chosen_store(Product.objects.public())
        names = products.values_list("category__name", flat=True).distinct()
        # Stores name their own categories, so "Food" and "food" are the same choice here.
        categories = {name.casefold(): name for name in names}
        return Response(
            CatalogFiltersSerializer(
                {"categories": [categories[key] for key in sorted(categories)]}
            ).data
        )


class StockMovementPagination(PageNumberPagination):
    page_size = 20


class StockMovementViewSet(
    mixins.ListModelMixin,
    mixins.CreateModelMixin,
    mixins.RetrieveModelMixin,
    viewsets.GenericViewSet,
):
    """List stock history and record atomic receiving, restock, or correction movements."""

    permission_classes = [IsAuthenticated, IsWorkspaceManagerOrReadOnly]
    pagination_class = StockMovementPagination
    CHART_DAYS = 14
    BEST_SELLER_COUNT = 5

    def get_queryset(self):
        queryset = StockMovement.objects.select_related("product", "performed_by").filter(
            product__workspace=get_user_workspace(self.request.user)
        )
        sku = self.request.query_params.get("sku", "").strip().upper()
        if sku:
            queryset = queryset.filter(product__sku=sku)
        movement_type = self.request.query_params.get("movement_type", "").strip().lower()
        if movement_type:
            queryset = queryset.filter(movement_type=movement_type)
        search = self.request.query_params.get("search", "").strip()
        if search:
            queryset = queryset.filter(
                Q(product__sku__icontains=search)
                | Q(product__name__icontains=search)
                | Q(reference__icontains=search)
            )
        return queryset

    def get_serializer_class(self):
        if self.action == "create":
            return StockMovementCreateSerializer
        return StockMovementSerializer

    @extend_schema(
        parameters=[
            OpenApiParameter("sku", OpenApiTypes.STR, OpenApiParameter.QUERY, description="Filter movements by exact SKU"),
            OpenApiParameter("search", OpenApiTypes.STR, OpenApiParameter.QUERY, description="Filter by SKU, product name, or reference"),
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

    @extend_schema(
        responses=DailyStockSerializer(many=True),
        filters=False,
        parameters=[
            OpenApiParameter("sku", OpenApiTypes.STR, OpenApiParameter.QUERY, description="Only this product"),
        ],
    )
    @action(detail=False, pagination_class=None)
    def daily(self, request):
        """Units added and removed on each of the last 14 days."""
        totals = StockMovement.objects.daily_totals(
            get_user_workspace(request.user),
            days=self.CHART_DAYS,
            sku=request.query_params.get("sku", "").strip().upper(),
        )
        return Response(DailyStockSerializer(totals, many=True).data)

    @extend_schema(responses=BestSellerSerializer(many=True), filters=False)
    @action(detail=False, pagination_class=None, url_path="best-sellers")
    def best_sellers(self, request):
        """The products that sold the most units in the last 14 days."""
        products = StockMovement.objects.best_sellers(
            get_user_workspace(request.user), days=self.CHART_DAYS, limit=self.BEST_SELLER_COUNT
        )
        return Response(BestSellerSerializer(products, many=True).data)


class InventoryAlertsViewSet(viewsets.ViewSet):
    """Count active products by stock status, and list those to restock."""

    permission_classes = [IsAuthenticated]

    @extend_schema(responses=InventoryAlertsResponseSerializer)
    def list(self, request):
        products = (
            Product.objects.active()
            .with_details()
            .filter(workspace=get_user_workspace(request.user))
        )
        sold_out = products.with_stock_status(Product.StockStatus.SOLD_OUT)
        low_stock = products.with_stock_status(Product.StockStatus.LOW_STOCK).order_by(
            "stock", "sku"
        )
        in_stock_count = products.with_stock_status(Product.StockStatus.IN_STOCK).count()
        counts = {
            "total_active": in_stock_count + len(low_stock) + len(sold_out),
            "in_stock": in_stock_count,
            "low_stock": len(low_stock),
            "sold_out": len(sold_out),
        }
        return Response(
            InventoryAlertsResponseSerializer(
                {
                    "counts": counts,
                    "sold_out_products": sold_out,
                    "low_stock_products": low_stock,
                }
            ).data
        )
