import { StockStatusBadge } from "@/components/stock-status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Product } from "@/routes/dashboard/products/-type";

export function LowStockTable({ products }: { products: Product[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>SKU</TableHead>
          <TableHead>Product</TableHead>
          <TableHead>Category</TableHead>
          <TableHead className="text-right">In Stock</TableHead>
          <TableHead className="text-right">Threshold</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {products.map((product) => (
          <TableRow key={product.id}>
            <TableCell className="font-mono text-xs">{product.sku}</TableCell>
            <TableCell className="font-medium">{product.name}</TableCell>
            <TableCell>{product.category.name}</TableCell>
            <TableCell className="text-right">
              <StockStatusBadge
                status={product.stock_status}
                stock={product.stock}
                showQuantity
              />
            </TableCell>
            <TableCell className="text-right text-muted-foreground">
              {product.low_stock_threshold}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
