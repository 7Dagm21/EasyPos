interface SearchableProduct {
  name: string;
  sku: string;
  barcode: string;
  category: { name: string };
}

/** Matches part of the name, SKU, barcode, or category, like the server's product search. */
export function matchesProduct(product: SearchableProduct, search: string): boolean {
  const text = search.trim().toLowerCase();
  return [product.name, product.sku, product.barcode, product.category.name].some((value) =>
    value.toLowerCase().includes(text),
  );
}
