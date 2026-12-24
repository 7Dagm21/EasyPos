"""Sales API views with atomic inventory decrement."""

import uuid
from decimal import Decimal

from django.db import transaction
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.accounts.permissions import get_user_workspace
from apps.inventory.models import Product
from apps.inventory.services import deduct_stock_for_sale
from apps.sales.models import Sale, SaleItem
from apps.sales.serializers import CheckoutInputSerializer, SaleSerializer


def _generate_receipt_number() -> str:
    stamp = timezone.now().strftime("%Y%m%d%H%M%S")
    suffix = uuid.uuid4().hex[:6].upper()
    return f"EPOS-{stamp}-{suffix}"


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def sale_list_view(request):
    """Return recent persisted POS sales receipts for the user's workspace."""
    workspace = get_user_workspace(request.user)
    sales = (
        Sale.objects.filter(workspace=workspace)
        .select_related("cashier")
        .prefetch_related("items")[:50]
    )
    return Response({"sales": SaleSerializer(sales, many=True).data}, status=status.HTTP_200_OK)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def checkout_view(request):
    """Validate cart items, decrement stock atomically in DB, and persist Sale receipt."""
    workspace = get_user_workspace(request.user)
    serializer = CheckoutInputSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    cart_items = serializer.validated_data["items"]
    payment_method = serializer.validated_data["payment_method"]

    requested_totals: dict[str, int] = {}
    for entry in cart_items:
        sku = entry["sku"].strip().upper()
        requested_totals[sku] = requested_totals.get(sku, 0) + entry["quantity"]

    with transaction.atomic():
        locked_products = {
            product.sku: product
            for product in Product.objects.select_for_update().filter(
                workspace=workspace,
                sku__in=requested_totals.keys(),
                is_active=True,
            )
        }

        for sku, total_qty in requested_totals.items():
            product = locked_products.get(sku)
            if product is None:
                return Response(
                    {"detail": f"Unknown product SKU: {sku}"},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if product.stock < total_qty:
                return Response(
                    {"detail": f"Insufficient stock for {sku}: requested {total_qty}, available {product.stock}."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        grand_total = Decimal("0.00")
        sale = Sale.objects.create(
            workspace=workspace,
            receipt_number=_generate_receipt_number(),
            cashier=request.user,
            total=Decimal("0.00"),
            currency="ETB",
            payment_method=payment_method,
        )

        deduct_stock_for_sale(
            locked_products=locked_products,
            requested_totals=requested_totals,
            user=request.user,
            receipt_number=sale.receipt_number,
        )

        sale_items: list[SaleItem] = []
        for sku, total_qty in requested_totals.items():
            product = locked_products[sku]
            subtotal = (product.unit_price * total_qty).quantize(Decimal("0.01"))
            grand_total += subtotal
            sale_items.append(
                SaleItem(
                    sale=sale,
                    product=product,
                    sku=product.sku,
                    product_name=product.name,
                    quantity=total_qty,
                    unit_price=product.unit_price,
                    subtotal=subtotal,
                )
            )

        SaleItem.objects.bulk_create(sale_items)
        sale.total = grand_total.quantize(Decimal("0.01"))
        sale.save(update_fields=["total"])

    sale = Sale.objects.select_related("cashier").prefetch_related("items").get(pk=sale.pk)
    return Response(SaleSerializer(sale).data, status=status.HTTP_201_CREATED)
