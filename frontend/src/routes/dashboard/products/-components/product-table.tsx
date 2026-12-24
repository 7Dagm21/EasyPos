import { Link } from "@tanstack/react-router";
import { Archive, History, MoreHorizontal, Pencil, RotateCcw, ScanBarcode } from "lucide-react";
import { StockStatusBadge } from "@/components/stock-status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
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
import { cn, formatMoney } from "@/lib/utils";
import type { Product } from "../-type";

interface ProductTableProps {
  products: Product[];
  onEdit: (product: Product) => void;
  onToggleArchived: (product: Product) => void;
}

export function ProductTable({ products, onEdit, onToggleArchived }: ProductTableProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>SKU / Barcode</TableHead>
          <TableHead>Product</TableHead>
          <TableHead>Category</TableHead>
          <TableHead className="text-right">Price</TableHead>
          <TableHead className="text-right">On Hand</TableHead>
          <TableHead>Availability</TableHead>
          <TableHead className="text-right">Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {products.map((product) => (
          <TableRow key={product.id} className={cn(!product.is_active && "opacity-60")}>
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
              <div className="flex items-center gap-2 font-medium">
                <span>{product.name}</span>
                {!product.is_active && <Badge variant="outline">Archived</Badge>}
              </div>
              <div className="text-xs text-muted-foreground tabular-nums">
                Reorder alert &le; {product.low_stock_threshold}
              </div>
            </TableCell>
            <TableCell>
              <Badge variant="secondary" className="font-normal">
                {product.category.name}
              </Badge>
            </TableCell>
            <TableCell className="text-right font-medium tabular-nums">
              {formatMoney(product.unit_price)}
            </TableCell>
            <TableCell className="text-right font-mono font-semibold tabular-nums">
              {product.stock}
            </TableCell>
            <TableCell>
              <StockStatusBadge status={product.stock_status} />
            </TableCell>
            <TableCell className="text-right">
              <div className="inline-flex items-center gap-1">
                <Button size="xs" variant="outline" onClick={() => onEdit(product)}>
                  <Pencil className="mr-1 size-3" />
                  Edit
                </Button>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button size="icon-xs" variant="ghost" aria-label="More actions">
                      <MoreHorizontal className="size-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-44">
                    <DropdownMenuItem asChild>
                      <Link to="/dashboard/inventory" search={{ tab: "history", sku: product.sku }}>
                        <History className="size-3.5" />
                        View Stock History
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      variant={product.is_active ? "destructive" : "default"}
                      onClick={() => onToggleArchived(product)}
                    >
                      {product.is_active ? (
                        <>
                          <Archive className="size-3.5" />
                          Archive Product
                        </>
                      ) : (
                        <>
                          <RotateCcw className="size-3.5" />
                          Restore Product
                        </>
                      )}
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
