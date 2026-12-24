import { Package } from "lucide-react";
import { useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { Pagination } from "@/components/pagination";
import { SearchInput } from "@/components/search-input";
import { matchesProduct } from "@/lib/product-search";
import type { StockStatus } from "@/lib/stock-status";
import { usePages } from "@/lib/use-pages";
import type { Product } from "@/routes/dashboard/products/-type";
import { StockStatusCards } from "./stock-status-cards";
import { StockTable } from "./stock-table";

const PAGE_SIZE = 10;

/** What needs restocking comes first. */
const URGENCY: Record<StockStatus, number> = { sold_out: 0, low_stock: 1, in_stock: 2 };

interface StockLevelsProps {
  products: Product[];
  status?: StockStatus;
  onStatusChange: (status: StockStatus | undefined) => void;
  onChangeStock?: (product: Product) => void;
  onViewHistory: (product: Product) => void;
}

export function StockLevels({
  products,
  status,
  onStatusChange,
  onChangeStock,
  onViewHistory,
}: StockLevelsProps) {
  const [search, setSearch] = useState("");
  const matching = products
    .filter(
      (product) =>
        (!status || product.stock_status === status) && matchesProduct(product, search),
    )
    .sort(
      (a, b) =>
        URGENCY[a.stock_status] - URGENCY[b.stock_status] || a.name.localeCompare(b.name),
    );
  const { visible, pagination, goToFirstPage } = usePages(matching, PAGE_SIZE);

  if (products.length === 0) {
    return (
      <EmptyState
        icon={Package}
        title="No products yet"
        description="Stock levels appear here once the store has products."
      />
    );
  }

  return (
    <div className="space-y-4">
      <StockStatusCards
        products={products}
        value={status}
        onChange={(next) => {
          goToFirstPage();
          onStatusChange(next);
        }}
      />
      <SearchInput
        label="Search stock"
        placeholder="Search by name, SKU, or barcode"
        value={search}
        onChange={(value) => {
          setSearch(value);
          goToFirstPage();
        }}
      />
      {visible.length > 0 ? (
        <>
          <StockTable
            products={visible}
            onChangeStock={onChangeStock}
            onViewHistory={onViewHistory}
          />
          <Pagination label="Stock pages" {...pagination} />
        </>
      ) : (
        <EmptyState
          icon={Package}
          title="No products match"
          description="Try a different search or stock status."
        />
      )}
    </div>
  );
}
