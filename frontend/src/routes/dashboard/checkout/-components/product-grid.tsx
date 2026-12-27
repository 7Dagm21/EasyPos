import { Plus } from "lucide-react";
import { ProductThumbnail } from "@/components/product-thumbnail";
import { StockStatusBadge } from "@/components/stock-status-badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatMoney } from "@/lib/utils";
import type { Product } from "@/routes/dashboard/products/-type";

interface ProductGridProps {
  products: Product[];
  quantityOf: (product: Product) => number;
  onAdd: (product: Product) => void;
  /** While a sale is being saved. */
  disabled: boolean;
}

export function ProductGrid({ products, quantityOf, onAdd, disabled }: ProductGridProps) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {products.map((product) => {
        const inCart = quantityOf(product);
        return (
          <Card key={product.id} className="justify-between">
            <CardHeader>
              <CardTitle className="text-balance break-words">{product.name}</CardTitle>
              <CardDescription>
                {product.sku} · {product.category.name}
              </CardDescription>
              <CardAction>
                <StockStatusBadge
                  status={product.stock_status}
                  stock={product.stock}
                  showQuantity
                />
              </CardAction>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <ProductThumbnail image={product.cover_image} className="size-12" />
                <span className="text-base font-semibold tabular-nums">
                  {formatMoney(product.unit_price)}
                </span>
              </div>
              <Button
                disabled={disabled || inCart >= product.stock}
                aria-label={`Add ${product.name}`}
                onClick={() => onAdd(product)}
              >
                <Plus />
                {inCart > 0 ? `Add (${inCart} in cart)` : "Add"}
              </Button>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
