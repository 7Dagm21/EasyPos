import { History } from "lucide-react";
import { StockStatusBadge } from "@/components/stock-status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Product } from "@/routes/dashboard/products/-type";

interface StockTableProps {
  products: Product[];
  /** Leave out for cashiers, who can only look. */
  onChangeStock?: (product: Product) => void;
  onViewHistory: (product: Product) => void;
}

export function StockTable({ products, onChangeStock, onViewHistory }: StockTableProps) {
  return (
    <Card className="py-0">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="pl-4">Product</TableHead>
            <TableHead className="hidden md:table-cell">Category</TableHead>
            <TableHead className="hidden text-right lg:table-cell">Warn at</TableHead>
            <TableHead className="hidden pl-6 sm:table-cell">Stock</TableHead>
            <TableHead>
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {products.map((product) => {
            const badge = (
              <StockStatusBadge status={product.stock_status} stock={product.stock} showQuantity />
            );
            return (
              <TableRow key={product.id}>
                <TableCell className="py-3 pl-4 break-words whitespace-normal">
                  <p className="font-medium">{product.name}</p>
                  <p className="text-muted-foreground">{product.sku}</p>
                  <div className="mt-1 sm:hidden">{badge}</div>
                </TableCell>
                <TableCell className="hidden md:table-cell">{product.category.name}</TableCell>
                <TableCell className="hidden text-right tabular-nums lg:table-cell">
                  {product.low_stock_threshold}
                </TableCell>
                <TableCell className="hidden pl-6 sm:table-cell">{badge}</TableCell>
                <TableCell className="pr-3">
                  <div className="flex items-center justify-end gap-1">
                    {onChangeStock && (
                      <Button
                        size="sm"
                        variant="outline"
                        aria-label={`Update stock of ${product.name}`}
                        onClick={() => onChangeStock(product)}
                      >
                        Update stock
                      </Button>
                    )}
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      title="Stock history"
                      aria-label={`Stock history of ${product.name}`}
                      onClick={() => onViewHistory(product)}
                    >
                      <History />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </Card>
  );
}
