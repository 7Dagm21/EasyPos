import { useQuery } from "@tanstack/react-query";
import { cn } from "cn";
import { History } from "lucide-react";
import { useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { ErrorState } from "@/components/error-state";
import { Pagination } from "@/components/pagination";
import { SearchInput } from "@/components/search-input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { MOVEMENTS_PAGE_SIZE } from "../-api";
import { stockMovementsQueryOptions } from "../-queries";
import type { MovementType, StockMovement } from "../-type";

const TYPE_LABELS: Record<MovementType, string> = {
  initial: "Opening stock",
  receiving: "Delivery",
  restock: "Restock",
  correction: "Correction",
  sale: "Sale",
};

const ALL = "all";

interface StockHistoryProps {
  /** Show one product only. */
  sku?: string;
  onShowAll: () => void;
}

export function StockHistory({ sku, onShowAll }: StockHistoryProps) {
  const [search, setSearch] = useState("");
  const [movementType, setMovementType] = useState<MovementType>();
  const [page, setPage] = useState(1);
  const { data, error, refetch, isPlaceholderData } = useQuery(
    stockMovementsQueryOptions({
      sku,
      movementType,
      page,
      search: useDebouncedValue(search.trim()) || undefined,
    }),
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        {sku ? (
          <>
            <p className="text-sm">
              Only showing <span className="font-medium">{data?.results[0]?.product_name ?? sku}</span>
            </p>
            <Button size="sm" variant="outline" onClick={onShowAll}>
              Show all products
            </Button>
          </>
        ) : (
          <SearchInput
            label="Search stock history"
            placeholder="Search product, SKU, or receipt"
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            className="sm:max-w-72"
          />
        )}
        <Select
          value={movementType ?? ALL}
          onValueChange={(value) => {
            setMovementType(value === ALL ? undefined : (value as MovementType));
            setPage(1);
          }}
        >
          <SelectTrigger aria-label="Kind of change" className="w-full sm:ml-auto sm:w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All changes</SelectItem>
            {Object.entries(TYPE_LABELS).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {error ? (
        <ErrorState
          title="Couldn't load the stock history"
          message={error.message}
          onRetry={() => void refetch()}
        />
      ) : !data ? (
        <Skeleton className="h-80 rounded-xl" />
      ) : data.count === 0 ? (
        <EmptyState
          icon={History}
          title="No stock changes found"
          description="Deliveries, corrections, and sales are listed here."
        />
      ) : (
        <div
          aria-busy={isPlaceholderData}
          className={cn("space-y-4 transition-opacity", isPlaceholderData && "opacity-60")}
        >
          <MovementTable movements={data.results} />
          <Pagination
            label="Stock history pages"
            page={page}
            pageSize={MOVEMENTS_PAGE_SIZE}
            total={data.count}
            onChange={setPage}
          />
        </div>
      )}
    </div>
  );
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });
}

function MovementTable({ movements }: { movements: StockMovement[] }) {
  return (
    <Card className="py-0">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="pl-4">Product</TableHead>
            <TableHead className="hidden sm:table-cell">What happened</TableHead>
            <TableHead className="pr-4 text-right sm:pr-2">Stock</TableHead>
            <TableHead className="hidden pr-4 pl-6 lg:table-cell">When and who</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {movements.map((movement) => {
            const isIncrease = movement.quantity_delta > 0;
            const label = TYPE_LABELS[movement.movement_type];
            const who = movement.performed_by_username ?? "System";
            return (
              <TableRow key={movement.id}>
                <TableCell className="py-3 pl-4 break-words whitespace-normal">
                  <p className="font-medium">{movement.product_name}</p>
                  <p className="text-muted-foreground">{movement.sku}</p>
                  <p className="text-muted-foreground lg:hidden">
                    <span className="sm:hidden">{label}, </span>
                    {formatTime(movement.created_at)}, {who}
                  </p>
                </TableCell>
                <TableCell className="hidden break-words whitespace-normal sm:table-cell">
                  <Badge variant="secondary">{label}</Badge>
                  {/* A sale's reason is always the same, so its receipt number is enough. */}
                  <p className="mt-1 text-muted-foreground">
                    {[movement.movement_type !== "sale" && movement.reason, movement.reference]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </TableCell>
                <TableCell className="pr-4 text-right tabular-nums sm:pr-2">
                  <p className={cn("font-medium", isIncrease ? "text-success" : "text-destructive")}>
                    {isIncrease ? "+" : "−"}
                    {Math.abs(movement.quantity_delta)}
                  </p>
                  <p className="text-muted-foreground">
                    {movement.stock_before} → {movement.stock_after}
                  </p>
                </TableCell>
                <TableCell className="hidden pr-4 pl-6 lg:table-cell">
                  <p>{formatTime(movement.created_at)}</p>
                  <p className="text-muted-foreground">{who}</p>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </Card>
  );
}
