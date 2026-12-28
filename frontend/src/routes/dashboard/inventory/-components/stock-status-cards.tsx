import { cn } from "cn";
import { AlertTriangle, CheckCircle2, type LucideIcon, Package, PackageX } from "lucide-react";
import type { StockStatus } from "@/lib/stock-status";
import type { Product } from "@/routes/dashboard/products/-type";

const OPTIONS: readonly {
  status?: StockStatus;
  label: string;
  icon: LucideIcon;
  iconClass: string;
}[] = [
  { label: "All products", icon: Package, iconClass: "bg-primary text-brand" },
  {
    status: "in_stock",
    label: "In stock",
    icon: CheckCircle2,
    iconClass: "bg-success/10 text-success",
  },
  {
    status: "low_stock",
    label: "Low stock",
    icon: AlertTriangle,
    iconClass: "bg-warning/10 text-warning",
  },
  {
    status: "sold_out",
    label: "Sold out",
    icon: PackageX,
    iconClass: "bg-destructive/10 text-destructive",
  },
];

interface StockStatusCardsProps {
  products: Product[];
  value?: StockStatus;
  onChange: (status: StockStatus | undefined) => void;
}

/** How many products have each status. Choosing one filters the table. */
export function StockStatusCards({ products, value, onChange }: StockStatusCardsProps) {
  return (
    <div role="group" aria-label="Filter by stock" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {OPTIONS.map(({ status, label, icon: Icon, iconClass }) => (
        <button
          key={label}
          type="button"
          aria-pressed={status === value}
          onClick={() => onChange(status)}
          className="flex items-center gap-3 rounded-2xl bg-card p-3 text-left shadow-card ring-1 ring-primary/8 outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring aria-pressed:bg-accent aria-pressed:ring-2 aria-pressed:ring-primary sm:p-4"
        >
          <span
            className={cn("hidden size-10 items-center justify-center rounded-xl sm:flex", iconClass)}
            aria-hidden="true"
          >
            <Icon className="size-5" />
          </span>
          <span>
            <span className="block text-sm text-muted-foreground">{label}</span>
            <span className="block text-xl font-semibold">
              {status
                ? products.filter(({ stock_status }) => stock_status === status).length
                : products.length}
            </span>
          </span>
        </button>
      ))}
    </div>
  );
}
