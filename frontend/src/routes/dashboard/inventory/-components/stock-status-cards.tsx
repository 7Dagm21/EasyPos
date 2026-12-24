import { AlertTriangle, CheckCircle2, Package, PackageX } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { StockStatus } from "@/lib/stock-status";
import { cn } from "@/lib/utils";
import type { InventoryAlertsResponse } from "../-type";

interface StockStatusCardsProps {
  counts: InventoryAlertsResponse["counts"];
  status?: StockStatus;
  onStatusChange: (status: StockStatus | undefined) => void;
}

export function StockStatusCards({ counts, status, onStatusChange }: StockStatusCardsProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Card
        size="sm"
        className={cn(
          "cursor-pointer transition-all hover:ring-foreground/25",
          !status && "ring-primary/40",
        )}
        onClick={() => onStatusChange(undefined)}
      >
        <CardHeader className="pb-1">
          <CardDescription className="flex items-center justify-between">
            <span>Active Products</span>
            <span className="flex size-7 items-center justify-center rounded-md bg-primary/10 text-primary">
              <Package className="size-3.5" />
            </span>
          </CardDescription>
          <CardTitle className="text-2xl tabular-nums">{counts.total_active}</CardTitle>
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground">
          Tracked in active inventory
        </CardContent>
      </Card>

      <Card
        size="sm"
        className={cn(
          "cursor-pointer transition-all hover:ring-success/40",
          status === "in_stock" && "ring-success/50",
        )}
        onClick={() =>
          onStatusChange(status === "in_stock" ? undefined : "in_stock")
        }
      >
        <CardHeader className="pb-1">
          <CardDescription className="flex items-center justify-between">
            <span>In Stock</span>
            <span className="flex size-7 items-center justify-center rounded-md bg-success/10 text-success">
              <CheckCircle2 className="size-3.5" />
            </span>
          </CardDescription>
          <CardTitle className="text-2xl text-success tabular-nums">
            {counts.in_stock}
          </CardTitle>
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground">Above reorder threshold</CardContent>
      </Card>

      <Card
        size="sm"
        className={cn(
          "cursor-pointer transition-all hover:ring-warning/40",
          status === "low_stock" && "ring-warning/60",
        )}
        onClick={() =>
          onStatusChange(status === "low_stock" ? undefined : "low_stock")
        }
      >
        <CardHeader className="pb-1">
          <CardDescription className="flex items-center justify-between">
            <span>Low Stock Alerts</span>
            <span className="flex size-7 items-center justify-center rounded-md bg-warning/10 text-warning">
              <AlertTriangle className="size-3.5" />
            </span>
          </CardDescription>
          <CardTitle className="text-2xl text-warning tabular-nums">
            {counts.low_stock}
          </CardTitle>
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground">At or below alert threshold</CardContent>
      </Card>

      <Card
        size="sm"
        className={cn(
          "cursor-pointer transition-all hover:ring-destructive/40",
          status === "sold_out" && "ring-destructive/60",
        )}
        onClick={() =>
          onStatusChange(status === "sold_out" ? undefined : "sold_out")
        }
      >
        <CardHeader className="pb-1">
          <CardDescription className="flex items-center justify-between">
            <span>Sold Out</span>
            <span className="flex size-7 items-center justify-center rounded-md bg-destructive/10 text-destructive">
              <PackageX className="size-3.5" />
            </span>
          </CardDescription>
          <CardTitle className="text-2xl text-destructive tabular-nums">
            {counts.sold_out}
          </CardTitle>
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground">Zero units remaining</CardContent>
      </Card>
    </div>
  );
}
