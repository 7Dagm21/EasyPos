import { Link } from "@tanstack/react-router";
import { Search } from "lucide-react";

/** The search box on the home page. A link to it moves the cursor there. */
export const PRODUCT_SEARCH_ID = "product-search";

export function focusProductSearch() {
  document.getElementById(PRODUCT_SEARCH_ID)?.focus();
}

export function ProductSearchLink({ className }: { className: string }) {
  return (
    <Link
      to="/"
      hash={PRODUCT_SEARCH_ID}
      // Already on the home page, keep what is filtered there.
      search={(current) => current}
      onClick={focusProductSearch}
      className={className}
    >
      <Search className="size-4" aria-hidden="true" />
      {/* Phones only have room for the icon. */}
      <span className="max-sm:sr-only">Search</span>
    </Link>
  );
}
