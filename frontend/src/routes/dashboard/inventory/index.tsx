import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ArrowUpDown, Boxes, History, Package } from "lucide-react";
import { useMemo, useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { RouteError } from "@/components/route-error";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { productsQueryOptions } from "@/routes/dashboard/products/-queries";
import type { Product } from "@/routes/dashboard/products/-type";
import { AttentionList } from "./-components/attention-list";
import { StockAdjustmentDialog } from "./-components/stock-adjustment-dialog";
import { StockMovementsPanel } from "./-components/stock-movements-panel";
import { StockStatusCards } from "./-components/stock-status-cards";
import { StockTable } from "./-components/stock-table";
import { StockToolbar } from "./-components/stock-toolbar";
import { inventoryAlertsQueryOptions, useCreateStockMovement } from "./-queries";
import { inventorySearchSchema } from "./-schema";
import type { AdjustmentType, InventorySearch, InventoryTab } from "./-type";

const QUICK_RESTOCK_QUANTITY = 5;

export const Route = createFileRoute("/dashboard/inventory/")({
  validateSearch: inventorySearchSchema,
  loaderDeps: ({ search: { search, status } }) => ({ search, stockStatus: status }),
  loader: async ({ context: { queryClient }, deps }) => {
    await Promise.all([
      queryClient.query({ ...productsQueryOptions(deps), staleTime: "static" }),
      queryClient.query({ ...inventoryAlertsQueryOptions(), staleTime: "static" }),
    ]);
  },
  errorComponent: ({ error }) => <RouteError title="Unable to load inventory" error={error} />,
  component: InventoryPage,
});

function InventoryPage() {
  const navigate = Route.useNavigate();
  const { search, status, tab = "stock", sku, moveType } = Route.useSearch();
  const { data: products } = useSuspenseQuery(
    productsQueryOptions({ search, stockStatus: status }),
  );
  const { data: alerts } = useSuspenseQuery(inventoryAlertsQueryOptions());
  const quickRestockMutation = useCreateStockMovement();

  const [adjustDialogOpen, setAdjustDialogOpen] = useState(false);
  const [adjustTarget, setAdjustTarget] = useState<Product | null>(null);
  const [adjustType, setAdjustType] = useState<AdjustmentType>("receiving");

  const hasActiveFilters = Boolean(search || status);
  const attentionItems = useMemo(
    () => [...alerts.sold_out_products, ...alerts.low_stock_products],
    [alerts],
  );
  // Filters can hide the target product, so merge every source. Fresh data wins per SKU.
  const adjustableProducts = useMemo(
    () =>
      Array.from(
        new Map(
          [...(adjustTarget ? [adjustTarget] : []), ...attentionItems, ...products].map((p) => [
            p.sku,
            p,
          ]),
        ).values(),
      ),
    [products, attentionItems, adjustTarget],
  );

  function updateSearch(patch: InventorySearch) {
    void navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true });
  }

  function openAdjustment(product: Product | null, type: AdjustmentType) {
    setAdjustTarget(product);
    setAdjustType(type);
    setAdjustDialogOpen(true);
  }

  function quickRestock(product: Product) {
    quickRestockMutation.mutate({
      sku: product.sku,
      movement_type: "restock",
      quantity: QUICK_RESTOCK_QUANTITY,
      reference: "",
      reason: `Quick shelf restock (+${QUICK_RESTOCK_QUANTITY})`,
    });
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inventory"
        description="Track stock levels, receive deliveries, and correct counts."
      >
        <Button
          disabled={products.length === 0}
          onClick={() => openAdjustment(products[0] ?? null, "receiving")}
        >
          <ArrowUpDown className="mr-1.5 size-4" />
          Record stock change
        </Button>
      </PageHeader>

      <StockStatusCards
        counts={alerts.counts}
        status={status}
        onStatusChange={(next) => updateSearch({ tab: undefined, status: next })}
      />

      <AttentionList
        items={attentionItems}
        counts={alerts.counts}
        onRestock={(product) => openAdjustment(product, "restock")}
      />

      <Tabs
        value={tab}
        onValueChange={(value) =>
          updateSearch({ tab: (value as InventoryTab) === "history" ? "history" : undefined })
        }
      >
        <TabsList>
          <TabsTrigger value="stock">
            <Boxes className="size-3.5" />
            Stock Levels ({products.length})
          </TabsTrigger>
          <TabsTrigger value="history">
            <History className="size-3.5" />
            Stock History
          </TabsTrigger>
        </TabsList>

        <TabsContent value="stock" className="mt-4">
          <Card>
            <CardHeader className="space-y-3">
              <div>
                <CardTitle>Stock Levels</CardTitle>
                <CardDescription>
                  Showing {products.length} item{products.length === 1 ? "" : "s"}
                  {hasActiveFilters ? " matching active filters" : " in active inventory"}
                </CardDescription>
              </div>
              <StockToolbar
                filters={{ search, status }}
                counts={alerts.counts}
                hasActiveFilters={hasActiveFilters}
                onChange={updateSearch}
                onReset={() => updateSearch({ search: undefined, status: undefined })}
              />
            </CardHeader>

            <CardContent>
              {quickRestockMutation.error && (
                <p className="mb-3 rounded-md bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
                  {quickRestockMutation.error.message}
                </p>
              )}

              {products.length === 0 ? (
                <EmptyState
                  icon={Package}
                  title={hasActiveFilters ? "No products match these filters" : "No products yet"}
                  description={
                    hasActiveFilters
                      ? "Try a different search or status."
                      : "Products appear here after you add them to the catalog."
                  }
                />
              ) : (
                <StockTable
                  products={products}
                  isRestocking={quickRestockMutation.isPending}
                  onQuickRestock={quickRestock}
                  onAdjust={openAdjustment}
                  onViewHistory={(nextSku) => updateSearch({ tab: "history", sku: nextSku })}
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="history" className="mt-4">
          <StockMovementsPanel
            skuFilter={sku}
            onSkuFilterChange={(nextSku) => updateSearch({ sku: nextSku })}
            typeFilter={moveType}
            onTypeFilterChange={(nextType) => updateSearch({ moveType: nextType })}
          />
        </TabsContent>
      </Tabs>

      <StockAdjustmentDialog
        open={adjustDialogOpen}
        onOpenChange={setAdjustDialogOpen}
        products={adjustableProducts}
        initialProduct={adjustTarget}
        initialType={adjustType}
      />
    </div>
  );
}
