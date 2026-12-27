import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useAuth } from "@/auth/AuthContext";
import { canManageStore } from "@/auth/roles";
import { BackLink } from "@/components/back-link";
import { DailyStockChart } from "@/components/daily-stock-chart";
import { PageHeader } from "@/components/page-header";
import { ProductGallery } from "@/components/product-gallery";
import { StockStatusBadge } from "@/components/stock-status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateTime, formatMoney } from "@/lib/utils";
import { dailyStockQueryOptions } from "@/routes/dashboard/inventory/-queries";
import { ArchiveProductDialog } from "../-components/archive-product-dialog";
import { ProductLoader } from "../-components/product-loader";
import type { Product } from "../-type";

export const Route = createFileRoute("/dashboard/products/$productId/")({
  component: ProductPage,
});

function ProductPage() {
  const { productId } = Route.useParams();
  return (
    <div className="space-y-6">
      <BackLink to="/dashboard/products">Products</BackLink>
      <ProductLoader id={productId}>
        {(product) => <ProductDetails key={product.id} product={product} />}
      </ProductLoader>
    </div>
  );
}

function ProductDetails({ product }: { product: Product }) {
  const { user } = useAuth();
  const canManage = canManageStore(user);
  const [isArchiving, setIsArchiving] = useState(false);
  const daily = useQuery(dailyStockQueryOptions(product.sku));
  const facts = [
    ["Price", formatMoney(product.unit_price)],
    ["Category", product.category.name],
    ["SKU", product.sku],
    ["Barcode", product.barcode || "None"],
    ["Low stock warning at", product.low_stock_threshold],
    ...(canManage ? [["Stock value", formatMoney(product.unit_price * product.stock)]] : []),
    ["Last changed", formatDateTime(product.updated_at)],
  ];

  return (
    <>
      <PageHeader title={product.name}>
        {canManage && (
          <>
            <Button variant="outline" onClick={() => setIsArchiving(true)}>
              {product.is_active ? "Archive" : "Restore"}
            </Button>
            <Button asChild>
              <Link
                to="/dashboard/products/$productId/edit"
                params={{ productId: String(product.id) }}
              >
                Edit product
              </Link>
            </Button>
          </>
        )}
      </PageHeader>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <ProductGallery product={product}>
              {canManage && (
                <Button size="sm" variant="outline" className="mt-2" asChild>
                  <Link
                    to="/dashboard/products/$productId/edit"
                    params={{ productId: String(product.id) }}
                  >
                    Add pictures
                  </Link>
                </Button>
              )}
            </ProductGallery>
            <p className="break-words whitespace-pre-line text-muted-foreground">
              {product.description || "No description."}
            </p>
            <dl className="grid grid-cols-2 gap-4">
              {facts.map(([label, value]) => (
                <div key={label} className="min-w-0">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="mt-1 font-medium break-words">{value}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex flex-wrap items-center gap-2">
                Stock
                <StockStatusBadge status={product.stock_status} stock={product.stock} showQuantity />
                {!product.is_active && <Badge variant="secondary">Archived</Badge>}
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {canManage && product.is_active && (
                <Button variant="outline" asChild>
                  <Link to="/dashboard/inventory" search={{ update: product.id }}>
                    Update stock
                  </Link>
                </Button>
              )}
              <Button variant="outline" asChild>
                <Link to="/dashboard/inventory" search={{ tab: "history", sku: product.sku }}>
                  View stock history
                </Link>
              </Button>
            </CardContent>
          </Card>
          <DailyStockChart
            days={daily.data}
            error={daily.error}
            onRetry={() => void daily.refetch()}
          />
        </div>
      </div>

      {isArchiving && (
        <ArchiveProductDialog
          product={product}
          onClose={() => setIsArchiving(false)}
          onDone={() => setIsArchiving(false)}
        />
      )}
    </>
  );
}
