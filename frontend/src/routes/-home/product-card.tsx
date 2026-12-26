import { ProductThumbnail } from "@/components/product-thumbnail";
import { StockStatusBadge } from "@/components/stock-status-badge";
import { Card, CardContent } from "@/components/ui/card";
import { formatMoney } from "@/lib/utils";
import type { Product } from "@/routes/dashboard/products/-type";

export function ProductCard({ product }: { product: Product }) {
  return (
    <Card className="h-full">
      <CardContent className="flex h-full flex-col gap-4">
        <ProductThumbnail image={product.cover_image} className="aspect-square w-full" />
        <div className="space-y-1">
          <p className="text-sm text-muted-foreground">{product.category.name}</p>
          <h2 className="font-medium break-words">{product.name}</h2>
        </div>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2">
          <p className="text-lg font-semibold tabular-nums">{formatMoney(product.unit_price)}</p>
          <StockStatusBadge status={product.stock_status} />
        </div>
      </CardContent>
    </Card>
  );
}
