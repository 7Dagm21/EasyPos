import { useQuery } from "@tanstack/react-query";
import { ArrowDownLeft, ArrowUpRight, Search, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { stockMovementsQueryOptions } from "../-queries";
import type { MovementType } from "../-type";

interface StockMovementsPanelProps {
  skuFilter?: string;
  onSkuFilterChange: (sku: string | undefined) => void;
  typeFilter?: MovementType;
  onTypeFilterChange: (type: MovementType | undefined) => void;
}

const MOVEMENT_CONFIG: Record<MovementType, { label: string; badgeClass: string }> = {
  initial: {
    label: "Initial",
    badgeClass: "border-border bg-muted/60 text-muted-foreground",
  },
  receiving: {
    label: "Receiving",
    badgeClass:
      "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
  },
  restock: {
    label: "Restock",
    badgeClass:
      "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300",
  },
  correction: {
    label: "Correction",
    badgeClass:
      "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
  },
  sale: {
    label: "Sale",
    badgeClass:
      "border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-800 dark:bg-violet-950/60 dark:text-violet-300",
  },
};

export function StockMovementsPanel({
  skuFilter,
  onSkuFilterChange,
  typeFilter,
  onTypeFilterChange,
}: StockMovementsPanelProps) {
  const { data: movements = [], isPending, error } = useQuery(
    stockMovementsQueryOptions({
      sku: skuFilter,
      movementType: typeFilter,
    }),
  );

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle>Stock Movement Ledger</CardTitle>
            <CardDescription>
              Audit trail of deliveries, restocks, physical count corrections, and POS checkouts.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-44">
              <Search className="pointer-events-none absolute top-2 left-2.5 size-4 text-muted-foreground" />
              <Input
                value={skuFilter ?? ""}
                onChange={(e) => onSkuFilterChange(e.target.value || undefined)}
                placeholder="Exact SKU..."
                className="pr-7 pl-8 font-mono text-xs uppercase"
              />
              {skuFilter && (
                <Button
                  type="button"
                  size="icon-xs"
                  variant="ghost"
                  className="absolute top-1 right-1"
                  onClick={() => onSkuFilterChange(undefined)}
                  title="Clear SKU filter"
                >
                  <X className="size-3" />
                </Button>
              )}
            </div>

            <Select
              value={typeFilter ?? "all"}
              onValueChange={(val) =>
                onTypeFilterChange(val === "all" ? undefined : (val as MovementType))
              }
            >
              <SelectTrigger className="w-40">
                <SelectValue placeholder="All movements" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All movements</SelectItem>
                <SelectItem value="receiving">Receiving</SelectItem>
                <SelectItem value="restock">Restock</SelectItem>
                <SelectItem value="correction">Correction</SelectItem>
                <SelectItem value="sale">Sale</SelectItem>
                <SelectItem value="initial">Initial</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {error && <p className="mb-3 text-sm text-destructive">{error.message}</p>}
        {isPending ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Loading stock movements...
          </p>
        ) : movements.length === 0 ? (
          <div className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">
            No stock movements match the current filter.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Timestamp</TableHead>
                <TableHead>SKU</TableHead>
                <TableHead>Product</TableHead>
                <TableHead>Type</TableHead>
                <TableHead className="text-right">Delta</TableHead>
                <TableHead className="text-right">Before → After</TableHead>
                <TableHead>User</TableHead>
                <TableHead>Ref / Reason</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {movements.map((move) => {
                const isPositive = move.quantity_delta > 0;
                const moveStyle = MOVEMENT_CONFIG[move.movement_type];
                return (
                  <TableRow key={move.id}>
                    <TableCell className="text-xs text-muted-foreground tabular-nums">
                      {new Date(move.created_at).toLocaleString()}
                    </TableCell>
                    <TableCell className="font-mono text-xs font-medium">{move.sku}</TableCell>
                    <TableCell className="font-medium">{move.product_name}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className={cn("font-medium", moveStyle.badgeClass)}>
                        {moveStyle.label}
                      </Badge>
                    </TableCell>
                    <TableCell
                      className={cn(
                        "text-right font-mono font-semibold tabular-nums",
                        isPositive
                          ? "text-emerald-700 dark:text-emerald-400"
                          : "text-destructive",
                      )}
                    >
                      <span className="inline-flex items-center gap-0.5">
                        {isPositive ? (
                          <ArrowUpRight className="size-3.5" />
                        ) : (
                          <ArrowDownLeft className="size-3.5" />
                        )}
                        {isPositive ? `+${move.quantity_delta}` : move.quantity_delta}
                      </span>
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs tabular-nums">
                      {move.stock_before} → {move.stock_after}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {move.performed_by_username ?? "system"}
                    </TableCell>
                    <TableCell className="max-w-xs truncate text-xs text-muted-foreground">
                      {[move.reference, move.reason].filter(Boolean).join(" · ") || "—"}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
