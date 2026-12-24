import { History, MoreHorizontal, Plus, ScanBarcode, SlidersHorizontal, Truck } from "lucide-react";
import { StockStatusBadge } from "@/components/stock-status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Product } from "@/routes/dashboard/products/-type";
import type { AdjustmentType } from "../-type";

interface StockTableProps {
  products: Product[];
  isRestocking: boolean;
  onQuickRestock: (product: Product) => void;
  onAdjust: (product: Product, type: AdjustmentType) => void;
  onViewHistory: (sku: string) => void;
}

export function StockTable({
  products,
  isRestocking,
  onQuickRestock,
  onAdjust,
  onViewHistory,
}: StockTableProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>SKU / Barcode</TableHead>
          <TableHead>Product</TableHead>
          <TableHead>Category</TableHead>
          <TableHead className="text-right">On Hand</TableHead>
          <TableHead>Availability</TableHead>
          <TableHead className="text-right">Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {products.map((product) => (
          <TableRow key={product.id}>
            <TableCell>
              <div className="font-mono text-xs font-semibold">{product.sku}</div>
              {product.barcode && (
                <div className="mt-0.5 flex items-center gap-1 font-mono text-[11px] text-muted-foreground">
                  <ScanBarcode className="size-3" />
                  <span>{product.barcode}</span>
                </div>
              )}
            </TableCell>
            <TableCell>
              <div className="font-medium">{product.name}</div>
              <div className="text-xs text-muted-foreground tabular-nums">
                Reorder alert &le; {product.low_stock_threshold}
              </div>
            </TableCell>
            <TableCell>
              <Badge variant="secondary" className="font-normal">
                {product.category.name}
              </Badge>
            </TableCell>
            <TableCell className="text-right font-mono font-semibold tabular-nums">
              {product.stock}
            </TableCell>
            <TableCell>
              <StockStatusBadge status={product.stock_status} />
            </TableCell>
            <TableCell className="text-right">
              <div className="inline-flex items-center gap-1">
                <Button
                  size="xs"
                  variant="outline"
                  disabled={isRestocking}
                  onClick={() => onQuickRestock(product)}
                  title="Quick restock +5 units"
                >
                  <Plus className="mr-0.5 size-3" />5
                </Button>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button size="icon-xs" variant="ghost" aria-label="More actions">
                      <MoreHorizontal className="size-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-44">
                    <DropdownMenuItem onClick={() => onAdjust(product, "receiving")}>
                      <Truck className="size-3.5" />
                      Receive Delivery
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => onAdjust(product, "correction")}>
                      <SlidersHorizontal className="size-3.5" />
                      Stock Correction
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => onViewHistory(product.sku)}>
                      <History className="size-3.5" />
                      View Stock History
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
