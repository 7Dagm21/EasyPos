import { AlertTriangle } from "lucide-react";
import { useState } from "react";
import { StockStatusBadge } from "@/components/stock-status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { Product } from "@/routes/products/-type";
import type { InventoryAlertsResponse } from "../-type";

interface AttentionListProps {
  items: Product[];
  counts: InventoryAlertsResponse["counts"];
  onRestock: (product: Product) => void;
}

export function AttentionList({ items, counts, onRestock }: AttentionListProps) {
  const [showAllAlerts, setShowAllAlerts] = useState(false);
  const visibleItems = showAllAlerts ? items : items.slice(0, 6);
  const hasSoldOut = counts.sold_out > 0;

  if (items.length === 0) {
    return null;
  }

  return (
    <Card
      className={cn(
        "border-l-4",
        hasSoldOut
          ? "border-l-destructive bg-destructive/[0.03]"
          : "border-l-amber-500 bg-amber-50/40 dark:bg-amber-950/20",
      )}
    >
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle
              className={cn(
                "size-4",
                hasSoldOut ? "text-destructive" : "text-amber-600 dark:text-amber-400",
              )}
            />
            <CardTitle className="text-base">
              Attention Needed ({items.length})
            </CardTitle>
            <span className="text-xs text-muted-foreground">
              {counts.sold_out} sold out · {counts.low_stock} low stock
            </span>
          </div>
          {items.length > 6 && (
            <Button
              size="xs"
              variant="ghost"
              onClick={() => setShowAllAlerts((prev) => !prev)}
            >
              {showAllAlerts ? "Show fewer" : `Show all (${items.length})`}
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {visibleItems.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-2 rounded-lg border bg-background px-3 py-2 text-xs shadow-2xs"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {item.sku}
                  </span>
                  <span className="truncate font-medium">{item.name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <StockStatusBadge
                    status={item.stock_status}
                    stock={item.stock}
                    showQuantity
                  />
                  <span className="text-[11px] text-muted-foreground">
                    min {item.low_stock_threshold}
                  </span>
                </div>
              </div>
              <Button
                size="xs"
                variant="outline"
                onClick={() => onRestock(item)}
              >
                Restock
              </Button>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
