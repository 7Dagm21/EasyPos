import { Link } from "@tanstack/react-router";
import { Store } from "lucide-react";
import { ProductThumbnail } from "@/components/product-thumbnail";
import { StockStatusBadge } from "@/components/stock-status-badge";
import { Card, CardContent } from "@/components/ui/card";
import type { StoredImage } from "@/lib/images";
import type { StockStatus } from "@/lib/stock-status";
import { formatMoney } from "@/lib/utils";

interface ProductCardProps {
  product: {
    id: number;
    name: string;
    category: string;
    unit_price: number;
    stock_status: StockStatus;
    cover_image: StoredImage | null;
    store: { name: string };
  };
}

/** A public product, linking to its page. */
export function ProductCard({ product }: ProductCardProps) {
  return (
    <Card className="relative h-full gap-0 rounded-2xl py-0 transition-shadow focus-within:ring-2 focus-within:ring-ring hover:shadow-[0_1rem_2rem_rgb(11_46_107/0.14)]">
      <ProductThumbnail
        image={product.cover_image}
        className="aspect-square w-full rounded-none border-0"
      />
      <CardContent className="flex flex-1 flex-col gap-4 py-5 text-left">
        <div className="space-y-1">
          <p className="text-sm text-muted-foreground">{product.category}</p>
          <h2 className="text-base font-semibold break-words">
            {/* The link covers the whole card. */}
            <Link
              to="/products/$productId"
              params={{ productId: String(product.id) }}
              className="outline-none after:absolute after:inset-0"
            >
              {product.name}
            </Link>
          </h2>
          <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <Store className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="min-w-0 break-words">{product.store.name}</span>
          </p>
        </div>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2">
          <p className="text-lg font-semibold tabular-nums">{formatMoney(product.unit_price)}</p>
          <StockStatusBadge status={product.stock_status} />
        </div>
      </CardContent>
    </Card>
  );
}
