import { Plus } from "lucide-react";
import { StockStatusBadge } from "@/components/stock-status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatMoney } from "@/lib/utils";
import type { Product } from "@/routes/dashboard/products/-type";

interface ProductGridProps {
  products: Product[];
  /** Units already in the cart, by SKU. */
  quantities: Record<string, number>;
  onAdd: (product: Product) => void;
}

export function ProductGrid({ products, quantities, onAdd }: ProductGridProps) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {products.map((product) => {
        const inCartQty = quantities[product.sku] ?? 0;
        const remaining = product.stock - inCartQty;
        const isDisabled = product.stock <= 0 || remaining <= 0;

        return (
          <Card key={product.id} className="flex flex-col justify-between">
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-mono text-xs text-muted-foreground">{product.sku}</p>
                  <CardTitle className="mt-0.5 text-base">{product.name}</CardTitle>
                  <CardDescription>{product.category.name}</CardDescription>
                </div>
                <StockStatusBadge
                  status={product.stock_status}
                  stock={product.stock}
                  showQuantity
                />
              </div>
            </CardHeader>
            <CardContent className="flex items-center justify-between pt-0">
              <span className="text-base font-semibold">{formatMoney(product.unit_price)}</span>
              <Button
                type="button"
                size="sm"
                disabled={isDisabled}
                onClick={() => onAdd(product)}
              >
                <Plus className="mr-1 h-4 w-4" />
                {inCartQty > 0 ? `Add (${inCartQty} in cart)` : "Add"}
              </Button>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
