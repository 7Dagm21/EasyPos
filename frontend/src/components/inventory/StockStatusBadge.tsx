import type { StockStatus } from "@/api/client";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface StockStatusBadgeProps {
  status: StockStatus;
  stock?: number;
  showQuantity?: boolean;
  className?: string;
}

const STATUS_CONFIG: Record<
  StockStatus,
  { label: string; dotClass: string; badgeClass: string }
> = {
  in_stock: {
    label: "In stock",
    dotClass: "bg-emerald-500",
    badgeClass:
      "border-emerald-200/90 bg-emerald-50 text-emerald-700 dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-300",
  },
  low_stock: {
    label: "Low stock",
    dotClass: "bg-amber-500",
    badgeClass:
      "border-amber-200/90 bg-amber-50 text-amber-800 dark:border-amber-800/70 dark:bg-amber-950/60 dark:text-amber-300",
  },
  sold_out: {
    label: "Sold out",
    dotClass: "bg-destructive",
    badgeClass:
      "border-destructive/30 bg-destructive/10 text-destructive dark:border-destructive/50 dark:bg-destructive/20",
  },
};

export function computeStockStatus(stock: number, threshold: number): StockStatus {
  if (stock <= 0) return "sold_out";
  if (stock <= threshold) return "low_stock";
  return "in_stock";
}

export function StockStatusBadge({
  status,
  stock,
  showQuantity = false,
  className,
}: StockStatusBadgeProps) {
  const config = STATUS_CONFIG[status] ?? STATUS_CONFIG.in_stock;
  const text =
    showQuantity && typeof stock === "number" ? `${config.label} · ${stock}` : config.label;

  return (
    <Badge
      variant="outline"
      className={cn("gap-1.5 font-medium tabular-nums", config.badgeClass, className)}
    >
      <span className={cn("size-1.5 shrink-0 rounded-full", config.dotClass)} aria-hidden="true" />
      {text}
    </Badge>
  )
}
