import { Link, useLocation } from "@tanstack/react-router";
import { Search } from "lucide-react";

/** The search box on the products page. A link to it moves the cursor there. */
export const PRODUCT_SEARCH_ID = "product-search";

export function focusProductSearch() {
  document.getElementById(PRODUCT_SEARCH_ID)?.focus();
}

export function ProductSearchLink({ className }: { className: string }) {
  const isThere = useLocation({ select: ({ pathname }) => pathname === "/products" });
  return (
    <Link
      to="/products"
      hash={PRODUCT_SEARCH_ID}
      // Already on that page, keep what is filtered there.
      search={(current) => (isThere ? current : {})}
      // Only a part of the page, so Products is marked as the current one instead.
      activeOptions={{ includeHash: true }}
      onClick={focusProductSearch}
      className={className}
    >
      <Search className="size-4" aria-hidden="true" />
      {/* Phones only have room for the icon. */}
      <span className="max-sm:sr-only">Search</span>
    </Link>
  );
}
