"""Reconciliation API views backed by live database metrics."""

from datetime import timedelta
from decimal import Decimal

from django.db.models import F, Sum
from django.utils import timezone
from drf_spectacular.utils import extend_schema
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.accounts.models import WorkspaceMembership
from apps.accounts.permissions import IsWorkspaceManager, get_user_membership, get_user_workspace
from apps.inventory.models import Product
from apps.inventory.serializers import ProductSerializer
from apps.reconciliation.models import CashierShift
from apps.reconciliation.serializers import (
    CashierShiftSerializer,
    CloseShiftSerializer,
    DailySalesSerializer,
    OpenShiftSerializer,
    ReconciliationSummarySerializer,
    ReportFilterSerializer,
    SalesReportSerializer,
)
from apps.sales.models import Sale


class ReconciliationViewSet(viewsets.ViewSet):
    """Sales totals and stock value of the store, for owners and managers."""

    permission_classes = [IsAuthenticated, IsWorkspaceManager]
    CHART_DAYS = 14
    BEST_SELLER_COUNT = 10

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
        today = timezone.localdate()
        totals = Sale.objects.daily_totals(
            [get_user_workspace(request.user)], today - timedelta(days=self.CHART_DAYS - 1), today
        )
        return Response(DailySalesSerializer(totals, many=True).data)

    @extend_schema(parameters=[ReportFilterSerializer], responses=SalesReportSerializer)
    @action(detail=False, url_path="reports/sales")
    def sales_report(self, request):
        """Totals, sales per day, and best sellers for a range of days."""
        filters = ReportFilterSerializer(data=request.query_params)
        filters.is_valid(raise_exception=True)
        report = Sale.objects.report(
            get_user_workspace(request.user),
            filters.validated_data["date_from"],
            filters.validated_data["date_to"],
            best_seller_count=self.BEST_SELLER_COUNT,
        )
        return Response(SalesReportSerializer(report).data)


class ShiftPagination(PageNumberPagination):
    page_size = 20


class CashierShiftViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    """Everyone opens and closes their own shift. Owners and managers see everyone's."""

    serializer_class = CashierShiftSerializer
    pagination_class = ShiftPagination

    def get_queryset(self):
        membership = get_user_membership(self.request.user)
        shifts = CashierShift.objects.with_details().filter(workspace=membership.workspace)
        if membership.role == WorkspaceMembership.ROLE_CASHIER:
            shifts = shifts.filter(cashier=self.request.user)
        return shifts

    def shift_response(self, shift: CashierShift, status_code: int = status.HTTP_200_OK):
        return Response(
            self.get_serializer(self.get_queryset().get(pk=shift.pk)).data, status=status_code
        )

    @extend_schema(responses={200: CashierShiftSerializer, 204: None})
    @action(detail=False, pagination_class=None)
    def current(self, request):
        """The user's own open shift, or 204 when there is none."""
        shift = CashierShift.objects.open_for(get_user_workspace(request.user), request.user).first()
        if shift is None:
            return Response(status=status.HTTP_204_NO_CONTENT)
        return self.shift_response(shift)

    @extend_schema(request=OpenShiftSerializer, responses={201: CashierShiftSerializer})
    @action(detail=False, methods=["post"])
    def open(self, request):
        """Start a shift with the cash that is in the drawer."""
        data = OpenShiftSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        shift = CashierShift.objects.open(
            get_user_workspace(request.user), request.user, **data.validated_data
        )
        return self.shift_response(shift, status.HTTP_201_CREATED)

    @extend_schema(request=CloseShiftSerializer, responses=CashierShiftSerializer)
    @action(detail=False, methods=["post"])
    def close(self, request):
        """End the user's own shift with the cash they counted."""
        data = CloseShiftSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        shift = CashierShift.objects.close(
            get_user_workspace(request.user), request.user, **data.validated_data
        )
        return self.shift_response(shift)
