"""Product catalog and stock validation utilities for EasyPOS."""

from typing import Any, Dict, List


def list_products(products: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Return a shallow copy of available products sorted by SKU."""
    return [dict(item) for item in sorted(products, key=lambda p: p["sku"])]


def find_product(products: List[Dict[str, Any]], sku: str) -> Dict[str, Any]:
    """Locate a product by SKU or raise ValueError if not found."""
    for product in products:
        if product.get("sku") == sku:
            return product
    raise ValueError(f"Unknown product SKU: {sku}")


def reserve_stock(products: List[Dict[str, Any]], sku: str, quantity: int) -> int:
    """Decrement product stock safely, preventing zero/negative requests or negative stock.

    Returns the remaining stock quantity after reservation.
    """
    if quantity <= 0:
        raise ValueError("Quantity must be greater than zero.")

    product = find_product(products, sku)
    current_stock = int(product["stock"])
    if current_stock < quantity:
        raise ValueError(
            f"Insufficient stock for {sku}: requested {quantity}, available {current_stock}."
        )

    product["stock"] = current_stock - quantity
    return product["stock"]
