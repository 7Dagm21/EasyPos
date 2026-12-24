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

/** The product with exactly this barcode or SKU, as typed by a barcode scanner. */
export function findByCode<Product extends SearchableProduct>(
  products: Product[],
  code: string,
): Product | undefined {
  const text = code.trim().toLowerCase();
  if (!text) {
    return undefined;
  }
  return (
    products.find(({ barcode }) => barcode.toLowerCase() === text) ??
    products.find(({ sku }) => sku.toLowerCase() === text)
  );
}
