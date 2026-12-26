import { Link } from "@tanstack/react-router";
import { MoreHorizontal } from "lucide-react";
import { ProductThumbnail } from "@/components/product-thumbnail";
import { StockStatusBadge } from "@/components/stock-status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
import { formatMoney } from "@/lib/utils";
import type { Product } from "../-type";

interface ProductTableProps {
  products: Product[];
  /** Leave out for cashiers, who can only look. */
  onArchive?: (product: Product) => void;
}

export function ProductTable({ products, onArchive }: ProductTableProps) {
  return (
    <Card className="py-0">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="pl-4">Product</TableHead>
            <TableHead className="hidden lg:table-cell">Barcode</TableHead>
            <TableHead className="hidden md:table-cell">Category</TableHead>
            <TableHead className="text-right">Price</TableHead>
            <TableHead className="hidden pl-6 sm:table-cell">Stock</TableHead>
            {onArchive && (
              <TableHead className="w-12">
                <span className="sr-only">Actions</span>
              </TableHead>
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {products.map((product) => {
            const stock = (
              <StockStatusBadge status={product.stock_status} stock={product.stock} showQuantity />
            );
            return (
              <TableRow key={product.id}>
                <TableCell className="py-3 pl-4 break-words whitespace-normal">
                  <div className="flex items-center gap-3">
                    <ProductThumbnail image={product.cover_image} className="size-11" />
                    <div className="min-w-0">
                      <p className="font-medium">
                        <Link
                          to="/dashboard/products/$productId"
                          params={{ productId: String(product.id) }}
                          className="rounded-sm outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          {product.name}
                        </Link>{" "}
                        {!product.is_active && <Badge variant="secondary">Archived</Badge>}
                      </p>
                      <p className="text-muted-foreground">{product.sku}</p>
                      <div className="mt-1 sm:hidden">{stock}</div>
                    </div>
                  </div>
                </TableCell>
                <TableCell className="hidden text-muted-foreground tabular-nums lg:table-cell">
                  {product.barcode || "None"}
                </TableCell>
                <TableCell className="hidden md:table-cell">{product.category.name}</TableCell>
                <TableCell className="text-right font-medium tabular-nums">
                  {formatMoney(product.unit_price)}
                </TableCell>
                <TableCell className="hidden pl-6 sm:table-cell">{stock}</TableCell>
                {onArchive && (
                  <TableCell className="pr-3 text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" aria-label={`Actions for ${product.name}`}>
                          <MoreHorizontal />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-44">
                        <DropdownMenuItem asChild>
                          <Link
                            to="/dashboard/products/$productId/edit"
                            params={{ productId: String(product.id) }}
                          >
                            Edit product
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild>
                          <Link
                            to="/dashboard/inventory"
                            search={{ tab: "history", sku: product.sku }}
                          >
                            View stock history
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          variant={product.is_active ? "destructive" : "default"}
                          onSelect={() => onArchive(product)}
                        >
                          {product.is_active ? "Archive" : "Restore"}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                )}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </Card>
  );
}
