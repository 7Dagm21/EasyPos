import { act, renderHook } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { useCart } from "@/routes/dashboard/checkout/-use-cart";
import type { Product } from "@/routes/dashboard/products/-type";

function product(id: number, unit_price: number, stock: number): Product {
  return { id, name: `Product ${id}`, sku: `SKU-${id}`, unit_price, stock } as Product;
}

const tea = product(1, 12.5, 5);
const milk = product(2, 45, 1);

function renderCart(products: Product[] | undefined = [tea, milk]) {
  return renderHook((current: Product[] | undefined) => useCart(current), {
    initialProps: products,
  });
}

describe("cart", () => {
  test("adds up units and prices", () => {
    const { result } = renderCart();
    act(() => result.current.setQuantity(tea, 2));
    act(() => result.current.setQuantity(milk, 1));
    expect(result.current.units).toBe(3);
    expect(result.current.total).toBe(70);
    expect(result.current.quantityOf(tea)).toBe(2);
  });

  test("never holds more than the stock", () => {
    const { result } = renderCart();
    act(() => result.current.setQuantity(tea, 9));
    expect(result.current.quantityOf(tea)).toBe(5);
    act(() => result.current.setQuantity(product(3, 10, 0), 1));
    expect(result.current.lines).toHaveLength(1);
  });

  test("removes a product at 0, and everything when cleared", () => {
    const { result } = renderCart();
    act(() => result.current.setQuantity(tea, 2));
    act(() => result.current.setQuantity(milk, 1));
    act(() => result.current.setQuantity(tea, 0));
    expect(result.current.lines.map((line) => line.product.id)).toEqual([milk.id]);
    act(() => result.current.clear());
    expect(result.current.units).toBe(0);
  });

  test("follows price and stock changes while it is open", () => {
    const { result, rerender } = renderCart();
    act(() => result.current.setQuantity(tea, 4));
    rerender([product(1, 20, 3), milk]);
    expect(result.current.total).toBe(80);
    // The quantity stays, so the cashier sees that it is now too high.
    expect(result.current.lines[0]).toMatchObject({ quantity: 4, product: { stock: 3 } });
  });

  test("marks an archived product as out of stock, but not while products load", () => {
    const { result, rerender } = renderCart();
    act(() => result.current.setQuantity(tea, 1));
    rerender([milk]);
    expect(result.current.lines[0].product.stock).toBe(0);
    rerender(undefined);
    expect(result.current.lines[0].product.stock).toBe(5);
  });
});
