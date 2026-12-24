import { useMemo, useState } from "react";
import type { Product } from "@/routes/dashboard/products/-type";
import type { CartLine } from "./-type";

/** Cart state. Quantities never exceed the stock known when the item was added. */
export function useCart() {
  const [cart, setCart] = useState<Record<string, CartLine>>({});

  const lines = useMemo(() => Object.values(cart), [cart]);
  const total = useMemo(
    () => lines.reduce((sum, line) => sum + line.product.unit_price * line.quantity, 0),
    [lines],
  );
  const quantities = useMemo(
    () => Object.fromEntries(lines.map((line) => [line.product.sku, line.quantity])),
    [lines],
  );

  function addToCart(product: Product) {
    setCart((prev) => {
      const existing = prev[product.sku];
      const nextQty = existing ? existing.quantity + 1 : 1;
      if (nextQty > product.stock) {
        return prev;
      }
      return {
        ...prev,
        [product.sku]: {
          product,
          quantity: nextQty,
        },
      };
    });
  }

  function updateQuantity(sku: string, delta: number) {
    setCart((prev) => {
      const existing = prev[sku];
      if (!existing) {
        return prev;
      }
      const nextQty = existing.quantity + delta;
      if (nextQty <= 0) {
        const next = { ...prev };
        delete next[sku];
        return next;
      }
      if (nextQty > existing.product.stock) {
        return prev;
      }
      return {
        ...prev,
        [sku]: { ...existing, quantity: nextQty },
      };
    });
  }

  function removeFromCart(sku: string) {
    setCart((prev) => {
      const next = { ...prev };
      delete next[sku];
      return next;
    });
  }

  function clearCart() {
    setCart({});
  }

  return { lines, total, quantities, addToCart, updateQuantity, removeFromCart, clearCart };
}
