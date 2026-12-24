import { useState } from "react";
import type { Product } from "@/routes/dashboard/products/-type";
import type { CartLine } from "./-type";

/** The cart, always at the current price and stock of `products` (undefined while loading). */
export function useCart(products: Product[] | undefined) {
  const [added, setAdded] = useState<CartLine[]>([]);

  const lines = added.map(({ product, quantity }): CartLine => {
    const current = products?.find(({ id }) => id === product.id);
    // A product missing from the list was archived, so it can't be sold any more.
    return { product: current ?? (products ? { ...product, stock: 0 } : product), quantity };
  });

  function quantityOf(product: Product): number {
    return added.find((line) => line.product.id === product.id)?.quantity ?? 0;
  }

  /** Limited to the stock. A quantity of 0 removes the product. */
  function setQuantity(product: Product, quantity: number) {
    const allowed = Math.min(quantity, product.stock);
    setAdded((current) => {
      if (allowed <= 0) {
        return current.filter((line) => line.product.id !== product.id);
      }
      if (!current.some((line) => line.product.id === product.id)) {
        return [...current, { product, quantity: allowed }];
      }
      return current.map((line) =>
        line.product.id === product.id ? { product, quantity: allowed } : line,
      );
    });
  }

  return {
    lines,
    units: lines.reduce((sum, { quantity }) => sum + quantity, 0),
    total: lines.reduce((sum, { product, quantity }) => sum + product.unit_price * quantity, 0),
    quantityOf,
    setQuantity,
    clear: () => setAdded([]),
  };
}

export type Cart = ReturnType<typeof useCart>;
