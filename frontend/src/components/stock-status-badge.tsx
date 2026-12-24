import { Badge } from "@/components/ui/badge";
import type { StockStatus } from "@/lib/stock-status";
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
    dotClass: "bg-success",
    badgeClass:
      "border-success/25 bg-success/10 text-success",
  },
  low_stock: {
    label: "Low stock",
    dotClass: "bg-warning",
    badgeClass:
      "border-warning/25 bg-warning/10 text-warning",
  },
  sold_out: {
    label: "Sold out",
    dotClass: "bg-destructive",
    badgeClass:
      "border-destructive/30 bg-destructive/10 text-destructive",
  },
};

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
