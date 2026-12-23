import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { InventoryAlertsResponse, InventorySearch } from "../-type";

interface StockToolbarProps {
  filters: Pick<InventorySearch, "search" | "status">;
  counts: InventoryAlertsResponse["counts"];
  hasActiveFilters: boolean;
  onChange: (patch: Pick<InventorySearch, "search" | "status">) => void;
  onReset: () => void;
}

export function StockToolbar({
  filters: { search, status },
  counts,
  hasActiveFilters,
  onChange,
  onReset,
}: StockToolbarProps) {
  return (
    <div className="flex flex-wrap items-center gap-3">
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

      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            { value: undefined, label: "All", count: counts.total_active },
            { value: "in_stock", label: "In stock", count: counts.in_stock },
            { value: "low_stock", label: "Low stock", count: counts.low_stock },
            { value: "sold_out", label: "Sold out", count: counts.sold_out },
          ] as const
        ).map((option) => (
          <Button
            key={option.value ?? "all"}
            size="xs"
            variant={status === option.value ? "default" : "outline"}
            className="gap-1.5 tabular-nums"
            onClick={() => onChange({ status: option.value })}
          >
            <span>{option.label}</span>
            <span
              className={cn(
                "rounded-full px-1.5 py-0 text-[10px]",
                status === option.value
                  ? "bg-primary-foreground/20 text-primary-foreground"
                  : "bg-muted text-muted-foreground",
              )}
            >
              {option.count}
            </span>
          </Button>
        ))}
      </div>

      {hasActiveFilters && (
        <Button size="sm" variant="ghost" onClick={onReset}>
          <X className="mr-1 size-3" />
          Reset filters
        </Button>
      )}
    </div>
  );
}
