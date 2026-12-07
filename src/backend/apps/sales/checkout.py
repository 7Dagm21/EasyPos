"""Sales checkout processing for EasyPOS."""

from typing import Any, Dict, List

from apps.inventory.catalog import find_product, reserve_stock


def process_sale(
    products: List[Dict[str, Any]], cart_items: List[Dict[str, Any]]
) -> Dict[str, Any]:
    """Validate cart items, decrement stock atomically, and return a sale receipt."""
    if not cart_items:
        raise ValueError("Cart cannot be empty.")

    # Pre-validate all requested items before mutating inventory so failed sales do not leave partial decrements.
    requested_totals: Dict[str, int] = {}
    for entry in cart_items:
        sku = entry.get("sku", "")
        qty = int(entry.get("quantity", 0))
        if qty <= 0:
            raise ValueError("Item quantity must be greater than zero.")
        requested_totals[sku] = requested_totals.get(sku, 0) + qty

    for sku, total_qty in requested_totals.items():
        product = find_product(products, sku)
        if int(product["stock"]) < total_qty:
            raise ValueError(
                f"Insufficient stock for {sku}: requested {total_qty}, available {product['stock']}."
            )

    line_items: List[Dict[str, Any]] = []
    grand_total = 0.0
    for entry in cart_items:
        sku = entry["sku"]
        qty = int(entry["quantity"])
        product = find_product(products, sku)
        reserve_stock(products, sku, qty)
        unit_price = float(product["unit_price"])
        subtotal = round(unit_price * qty, 2)
        grand_total = round(grand_total + subtotal, 2)
        line_items.append(
            {
                "sku": sku,
                "name": product["name"],
                "quantity": qty,
                "unit_price": unit_price,
                "subtotal": subtotal,
            }
        )

    return {
        "items": line_items,
        "total": grand_total,
        "currency": "ETB",
    }
