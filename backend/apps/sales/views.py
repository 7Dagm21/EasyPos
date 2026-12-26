"""Sales API: checkout and receipts."""

import csv

from django.http import HttpResponse
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.accounts.permissions import IsWorkspaceManager, get_user_workspace
from apps.sales.models import Sale
from apps.sales.serializers import (
    CheckoutSerializer,
    SaleExportSerializer,
    SaleFilterSerializer,
    SaleSerializer,
)


class SalePagination(PageNumberPagination):
    page_size = 20


class SaleViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    viewsets.GenericViewSet,
):
    """Everyone in the store can sell and see its receipts."""

    serializer_class = SaleSerializer
    pagination_class = SalePagination
    lookup_field = "receipt_number"

    def get_queryset(self):
        sales = (
            Sale.objects.filter(workspace=get_user_workspace(self.request.user))
            .select_related("cashier", "workspace")
            .prefetch_related("items")
        )
        if self.action in ("list", "export"):
            filters = SaleFilterSerializer(data=self.request.query_params)
            filters.is_valid(raise_exception=True)
            # The ID keeps sales of the same moment from moving between pages.
            sales = sales.matching(**filters.validated_data).order_by("-created_at", "-pk")
        return sales

    @extend_schema(parameters=[SaleFilterSerializer])
    def list(self, request, *args, **kwargs):
        """The store's receipts, newest first."""
        return super().list(request, *args, **kwargs)

    @extend_schema(
        parameters=[SaleFilterSerializer], responses={(200, "text/csv"): OpenApiTypes.STR}
    )
    @action(
        detail=False,
        pagination_class=None,
        permission_classes=[IsAuthenticated, IsWorkspaceManager],
    )
    def export(self, request):
        """Every receipt that matches the filters, as a CSV file for owners and managers."""
        response = HttpResponse(
            content_type="text/csv; charset=utf-8",
            headers={"Content-Disposition": 'attachment; filename="receipts.csv"'},
        )
        columns = SaleExportSerializer.Meta.fields
        writer = csv.DictWriter(response, columns)
        writer.writerow({name: name.replace("_", " ").capitalize() for name in columns})
        writer.writerows(SaleExportSerializer(self.get_queryset(), many=True).data)
        return response

    @extend_schema(request=CheckoutSerializer, responses={201: SaleSerializer})
    @action(detail=False, methods=["post"])
    def checkout(self, request):
        """Sell the items in a cart and take them out of stock."""
        serializer = CheckoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        details = dict(serializer.validated_data)
        sale = Sale.objects.checkout(
            get_user_workspace(request.user), request.user, details.pop("items"), **details
        )
        return Response(self.get_serializer(sale).data, status=status.HTTP_201_CREATED)
