"""Domain services for atomic inventory operations and stock movement auditing."""

from django.db import transaction
from rest_framework.exceptions import ValidationError

from apps.accounts.models import Workspace
from apps.inventory.models import Product, StockMovement

STOCK_STATUS_LABELS: dict[str, str] = {
    "in_stock": "In stock",
    "low_stock": "Low stock",
    "sold_out": "Sold out",
}


def get_stock_status_label(status: str) -> str:
    """Return human-readable label for a canonical stock status key."""
    return STOCK_STATUS_LABELS.get(status, "In stock")


def apply_stock_adjustment(
    *,
    workspace: Workspace,
    sku: str,
    movement_type: str,
    user=None,
    quantity: int | None = None,
    new_stock: int | None = None,
    quantity_delta: int | None = None,
    reason: str = "",
    reference: str = "",
) -> StockMovement:
    """Atomically update a product's stock level and persist a StockMovement audit entry."""
    normalized_sku = sku.strip().upper()
    with transaction.atomic():
        product = (
            Product.objects.select_for_update()
            .filter(workspace=workspace, sku=normalized_sku, is_active=True)
            .first()
        )
        if product is None:
            raise ValidationError({"sku": f"Active product with SKU '{normalized_sku}' was not found."})

        stock_before = product.stock

        if movement_type in (
            StockMovement.MovementType.RECEIVING,
            StockMovement.MovementType.RESTOCK,
        ):
            if quantity is None or quantity <= 0:
                raise ValidationError({"quantity": "Receiving and restock movements require a positive quantity."})
            delta = quantity
            stock_after = stock_before + delta
        elif movement_type == StockMovement.MovementType.CORRECTION:
            if new_stock is not None:
                if new_stock < 0:
                    raise ValidationError({"new_stock": "Corrected stock cannot be negative."})
                delta = new_stock - stock_before
                stock_after = new_stock
            elif quantity_delta is not None:
                delta = quantity_delta
                stock_after = stock_before + delta
            else:
                raise ValidationError(
                    {"detail": "Correction movements require either 'new_stock' or 'quantity_delta'."}
                )
        else:
            raise ValidationError({"movement_type": f"Unsupported adjustment type '{movement_type}'."})

        if stock_after < 0:
            raise ValidationError(
                {
                    "detail": (
                        f"Adjustment would result in negative stock for {product.sku} "
                        f"(current {stock_before}, delta {delta})."
                    )
                }
            )
        if delta == 0:
            raise ValidationError({"detail": "Stock adjustment must change the current stock quantity."})

        product.stock = stock_after
        product.save(update_fields=["stock", "updated_at"])

        return StockMovement.objects.create(
            product=product,
            movement_type=movement_type,
            quantity_delta=delta,
            stock_before=stock_before,
            stock_after=stock_after,
            reason=reason.strip(),
            reference=reference.strip(),
            performed_by=user,
        )


def deduct_stock_for_sale(
    *,
    locked_products: dict[str, Product],
    requested_totals: dict[str, int],
    user,
    receipt_number: str,
) -> list[StockMovement]:
    """Decrement stock on pre-locked Product rows and record SALE movements inside an atomic block."""
    movements: list[StockMovement] = []
    for sku, total_qty in requested_totals.items():
        product = locked_products[sku]
        stock_before = product.stock
        product.stock = stock_before - total_qty
        product.save(update_fields=["stock", "updated_at"])
        movements.append(
            StockMovement(
                product=product,
                movement_type=StockMovement.MovementType.SALE,
                quantity_delta=-total_qty,
                stock_before=stock_before,
                stock_after=product.stock,
                reason="POS checkout sale",
                reference=receipt_number,
                performed_by=user,
            )
        )
    return StockMovement.objects.bulk_create(movements)
