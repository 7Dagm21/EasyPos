import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import type { z } from "zod";
import { useAuth } from "@/auth/AuthContext";
import { canManageStore } from "@/auth/roles";
import { DailyStockChart } from "@/components/daily-stock-chart";
import { ErrorState } from "@/components/error-state";
import { FormStatus } from "@/components/form-status";
import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { productsQueryOptions } from "@/routes/dashboard/products/-queries";
import { ChangeStockDialog } from "./-components/change-stock-dialog";
import { StockHistory } from "./-components/stock-history";
import { StockLevels } from "./-components/stock-levels";
import { StockValueChart } from "./-components/stock-value-chart";
import { dailyStockQueryOptions } from "./-queries";
import { inventorySearchSchema } from "./-schema";

export const Route = createFileRoute("/dashboard/inventory/")({
  validateSearch: inventorySearchSchema,
  component: InventoryPage,
});

function InventoryPage() {
  const { user } = useAuth();
  const canManage = canManageStore(user);
  const navigate = Route.useNavigate();
  const { status, tab = "stock", sku, update } = Route.useSearch();
  const { data: products, error, refetch } = useQuery(productsQueryOptions());
  const daily = useQuery({ ...dailyStockQueryOptions(), enabled: canManage });
  const changing = canManage ? products?.find(({ id }) => id === update) : undefined;
  const [notice, setNotice] = useState<string>();

  function updateSearch(patch: z.infer<typeof inventorySearchSchema>) {
    void navigate({ search: (current) => ({ ...current, ...patch }), replace: true });
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Inventory"
        description={
          canManage
            ? "See what to restock, and record deliveries and counts."
            : "See what is in stock and what is running low."
        }
      />

      {products ? (
        <>
          {canManage && products.length > 0 && (
            // On phones the stock list comes first.
            <div className="order-last grid gap-4 md:order-none lg:grid-cols-2">
              <DailyStockChart
                days={daily.data}
                error={daily.error}
                onRetry={() => void daily.refetch()}
              />
              <StockValueChart products={products} />
            </div>
          )}
          <Tabs
            value={tab}
            onValueChange={(value) =>
              updateSearch({ tab: value === "history" ? "history" : undefined, sku: undefined })
            }
            className="gap-4"
          >
            <TabsList>
              <TabsTrigger value="stock" className="px-3">
                Stock levels
              </TabsTrigger>
              <TabsTrigger value="history" className="px-3">
                History
              </TabsTrigger>
            </TabsList>
            <FormStatus success={notice} />
            <TabsContent value="stock">
              <StockLevels
                products={products}
                status={status}
                onStatusChange={(next) => updateSearch({ status: next })}
                onChangeStock={
                  canManage
                    ? (product) => {
                        setNotice(undefined);
                        updateSearch({ update: product.id });
                      }
                    : undefined
                }
                onViewHistory={(product) => updateSearch({ tab: "history", sku: product.sku })}
              />
            </TabsContent>
            <TabsContent value="history">
              {/* Start again from page 1 when the product changes. */}
              <StockHistory
                key={sku}
                sku={sku}
                onShowAll={() => updateSearch({ sku: undefined })}
              />
            </TabsContent>
          </Tabs>
        </>
      ) : error ? (
        <ErrorState
          title="Couldn't load inventory"
          message={error.message}
          onRetry={() => void refetch()}
        />
      ) : (
        <Skeleton className="h-96 rounded-2xl" />
      )}

      {changing && (
        <ChangeStockDialog
          key={changing.id}
          product={changing}
          onClose={() => updateSearch({ update: undefined })}
          onSaved={(stock) => {
            updateSearch({ update: undefined });
            setNotice(`${changing.name} now has ${stock} in stock.`);
          }}
        />
      )}
    </div>
  );
}
