import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Category, ProductSearch } from "../-type";

interface ProductToolbarProps {
  filters: ProductSearch;
  categories: Category[];
  hasActiveFilters: boolean;
  onChange: (patch: ProductSearch) => void;
  onReset: () => void;
}

export function ProductToolbar({
  filters: { search, category, archived },
  categories,
  hasActiveFilters,
  onChange,
  onReset,
}: ProductToolbarProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative w-64">
        <Search className="pointer-events-none absolute top-2 left-2.5 size-4 text-muted-foreground" />
        <Input
          className="pr-8 pl-8"
          value={search ?? ""}
          onChange={(e) => onChange({ search: e.target.value || undefined })}
          placeholder="Search SKU, barcode, name..."
        />
        {search && (
          <Button
            type="button"
            size="icon-xs"
            variant="ghost"
            className="absolute top-1 right-1"
            onClick={() => onChange({ search: undefined })}
            title="Clear search"
          >
            <X className="size-3" />
          </Button>
        )}
      </div>

      <Select
        value={category ?? "all"}
        onValueChange={(val) => onChange({ category: val === "all" ? undefined : val })}
      >
        <SelectTrigger className="w-48">
          <SelectValue placeholder="All categories" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All categories</SelectItem>
          {categories.map((cat) => (
            <SelectItem key={cat.id} value={cat.slug}>
              {cat.name} ({cat.product_count})
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <label className="flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs select-none hover:bg-muted/50">
        <input
          type="checkbox"
          checked={archived ?? false}
          onChange={(e) => onChange({ archived: e.target.checked || undefined })}
          className="size-3.5 accent-primary"
        />
        <span>Show archived</span>
      </label>

      {hasActiveFilters && (
        <Button size="sm" variant="ghost" onClick={onReset}>
          <X className="mr-1 size-3" />
          Reset filters
        </Button>
      )}
    </div>
  );
}
