import { Package } from "lucide-react";
import { type KeyboardEvent, useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { FormStatus } from "@/components/form-status";
import { Pagination } from "@/components/pagination";
import { SearchInput } from "@/components/search-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { findByCode, matchesProduct } from "@/lib/product-search";
import { usePages } from "@/lib/use-pages";
import type { CategorySummary, Product } from "@/routes/dashboard/products/-type";
import type { Cart } from "../-use-cart";
import { ProductGrid } from "./product-grid";

const PAGE_SIZE = 10;
const ALL = "all";

/** Touch screens would open the keyboard over the page. */
const hasKeyboard = window.matchMedia("(pointer: fine)").matches;

function categoriesOf(products: Product[]): CategorySummary[] {
  const byId = new Map(products.map(({ category }) => [category.id, category]));
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name));
}

interface ProductPickerProps {
  products: Product[];
  cart: Cart;
  onAdd: (product: Product) => void;
  /** While a sale is being saved. */
  disabled: boolean;
}

export function ProductPicker({ products, cart, onAdd, disabled }: ProductPickerProps) {
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState(ALL);
  const [scan, setScan] = useState<{ success?: string; error?: string }>({});
  const matching = products.filter(
    (product) =>
      (categoryId === ALL || String(product.category.id) === categoryId) &&
      matchesProduct(product, search),
  );
  const { visible, pagination, goToFirstPage } = usePages(matching, PAGE_SIZE);

  /** Scanners type the barcode and press Enter. */
  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Enter" || disabled || !search.trim()) {
      return;
    }
    const product = findByCode(products, search);
    if (!product) {
      // Selected, so the next scan replaces it instead of adding to it.
      event.currentTarget.select();
      setScan({ error: `No product has the barcode or SKU "${search.trim()}".` });
      return;
    }
    setSearch("");
    goToFirstPage();
    if (cart.quantityOf(product) >= product.stock) {
      setScan({
        error:
          product.stock > 0
            ? `All ${product.stock} of ${product.name} are already in the cart.`
            : `${product.name} is sold out.`,
      });
      return;
    }
    onAdd(product);
    setScan({ success: `${product.name} was added.` });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <SearchInput
          label="Scan or search products"
          placeholder="Scan a barcode, or search"
          autoFocus={hasKeyboard}
          autoComplete="off"
          value={search}
          onChange={(value) => {
            setSearch(value);
            setScan({});
            goToFirstPage();
          }}
          onKeyDown={handleKeyDown}
          className="sm:max-w-72"
        />
        <Select
          value={categoryId}
          onValueChange={(value) => {
            setCategoryId(value);
            goToFirstPage();
          }}
        >
          <SelectTrigger aria-label="Category" className="w-full sm:w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All categories</SelectItem>
            {categoriesOf(products).map(({ id, name }) => (
              <SelectItem key={id} value={String(id)}>
                {name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <FormStatus {...scan} />
      {visible.length > 0 ? (
        <>
          <ProductGrid
            products={visible}
            quantityOf={cart.quantityOf}
            onAdd={onAdd}
            disabled={disabled}
          />
          <Pagination label="Product pages" {...pagination} />
        </>
      ) : products.length > 0 ? (
        <EmptyState
          icon={Package}
          title="No products match"
          description="Try a different search or category."
        />
      ) : (
        <EmptyState
          icon={Package}
          title="No products to sell yet"
          description="An owner or manager can add them on the Products page."
        />
      )}
    </div>
  );
}
