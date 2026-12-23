import {
  useMutation,
  useQueryClient,
  useQueryErrorResetBoundary,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { createFileRoute, useNavigate, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Archive,
  ArrowUpDown,
  CheckCircle2,
  FolderKanban,
  History,
  MoreHorizontal,
  Package,
  PackagePlus,
  PackageX,
  Pencil,
  Plus,
  RotateCcw,
  ScanBarcode,
  Search,
  SlidersHorizontal,
  Truck,
  X,
} from "lucide-react";
import {
  archiveProduct,
  categoriesQueryOptions,
  createStockMovement,
  inventoryAlertsQueryOptions,
  productsQueryOptions,
  updateProduct,
  type MovementType,
  type Product,
  type StockStatus,
} from "@/api/client";
import { CategoryManagerDialog } from "@/components/inventory/CategoryManagerDialog";
import { ProductFormDialog } from "@/components/inventory/ProductFormDialog";
import { StockAdjustmentDialog } from "@/components/inventory/StockAdjustmentDialog";
import { StockMovementsPanel } from "@/components/inventory/StockMovementsPanel";
import { StockStatusBadge } from "@/components/inventory/StockStatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn, formatMoney } from "@/lib/utils";

type InventoryTab = "catalog" | "history";

interface InventorySearch {
  search?: string;
  category?: string;
  status?: StockStatus;
  archived?: boolean;
  tab?: InventoryTab;
  sku?: string;
  moveType?: MovementType;
}

const VALID_STATUSES: StockStatus[] = ["in_stock", "low_stock", "sold_out"];
const VALID_MOVE_TYPES: MovementType[] = [
  "initial",
  "receiving",
  "restock",
  "correction",
  "sale",
];

export const Route = createFileRoute("/_authenticated/inventory")({
  validateSearch: (raw: Record<string, unknown>): InventorySearch => {
    const rawStatus = typeof raw.status === "string" ? raw.status : "";
    const status = VALID_STATUSES.includes(rawStatus as StockStatus)
      ? (rawStatus as StockStatus)
      : undefined;
    const rawMoveType = typeof raw.moveType === "string" ? raw.moveType : "";
    const moveType = VALID_MOVE_TYPES.includes(rawMoveType as MovementType)
      ? (rawMoveType as MovementType)
      : undefined;
    const tab: InventoryTab | undefined =
      raw.tab === "history" ? "history" : raw.tab === "catalog" ? "catalog" : undefined;
    const archived =
      raw.archived === true || raw.archived === "true" || raw.archived === "1"
        ? true
        : undefined;
    const search = typeof raw.search === "string" && raw.search ? raw.search : undefined;
    const category = typeof raw.category === "string" && raw.category ? raw.category : undefined;
    const sku = typeof raw.sku === "string" && raw.sku ? raw.sku.toUpperCase() : undefined;

    return {
      ...(search ? { search } : {}),
      ...(category ? { category } : {}),
      ...(status ? { status } : {}),
      ...(archived ? { archived } : {}),
      ...(tab ? { tab } : {}),
      ...(sku ? { sku } : {}),
      ...(moveType ? { moveType } : {}),
    };
  },
  loaderDeps: ({ search }) => ({
    search: search.search ?? "",
    category: search.category ?? "",
    status: (search.status ?? "") as StockStatus | "",
    archived: Boolean(search.archived),
  }),
  loader: async ({ context: { queryClient }, deps }) => {
    await Promise.all([
      queryClient.query({
        ...productsQueryOptions({
          search: deps.search,
          category: deps.category,
          stockStatus: deps.status,
          includeInactive: deps.archived,
        }),
        staleTime: "static",
      }),
      queryClient.query({
        ...categoriesQueryOptions(),
        staleTime: "static",
      }),
      queryClient.query({
        ...inventoryAlertsQueryOptions(),
        staleTime: "static",
      }),
    ]);
  },
  errorComponent: InventoryErrorBoundary,
  component: InventoryPage,
});

function InventoryErrorBoundary({ error }: { error: unknown }) {
  const router = useRouter();
  const queryErrorResetBoundary = useQueryErrorResetBoundary();

  useEffect(() => {
    queryErrorResetBoundary.reset();
  }, [queryErrorResetBoundary]);

  return (
    <Card className="border-destructive">
      <CardHeader>
        <CardTitle className="text-destructive">Unable to load inventory</CardTitle>
        <CardDescription>
          {error instanceof Error ? error.message : "An unexpected error occurred."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button variant="outline" onClick={() => void router.invalidate()}>
          Retry
        </Button>
      </CardContent>
    </Card>
  );
}

function InventoryPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate({ from: Route.fullPath });
  const {
    search = "",
    category = "",
    status = "" as StockStatus | "",
    archived = false,
    tab = "catalog",
    sku: historySku = "",
    moveType = "" as MovementType | "",
  } = Route.useSearch();

  const [productDialogOpen, setProductDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [adjustDialogOpen, setAdjustDialogOpen] = useState(false);
  const [adjustTarget, setAdjustTarget] = useState<Product | null>(null);
  const [adjustType, setAdjustType] = useState<"receiving" | "restock" | "correction">("receiving");
  const [categoryDialogOpen, setCategoryDialogOpen] = useState(false);
  const [showAllAlerts, setShowAllAlerts] = useState(false);

  const productFilters = {
    search,
    category,
    stockStatus: status,
    includeInactive: archived,
  };

  const { data: products } = useSuspenseQuery(productsQueryOptions(productFilters));
  const { data: categories } = useSuspenseQuery(categoriesQueryOptions());
  const { data: alerts } = useSuspenseQuery(inventoryAlertsQueryOptions());

  async function invalidateAllInventory() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["inventory"] }),
      queryClient.invalidateQueries({ queryKey: ["reconciliation"] }),
    ]);
  }

  const quickRestockMutation = useMutation({
    mutationFn: ({ product, quantity }: { product: Product; quantity: number }) =>
      createStockMovement({
        sku: product.sku,
        movement_type: "restock",
        quantity,
        reason: "Quick shelf restock (+5)",
      }),
    onSuccess: invalidateAllInventory,
  });

  const archiveMutation = useMutation({
    mutationFn: (product: Product) =>
      product.is_active
        ? archiveProduct(product.sku)
        : updateProduct(product.sku, { is_active: true }),
    onSuccess: invalidateAllInventory,
  });

  function updateSearchParams(patch: {
    search?: string;
    category?: string;
    status?: StockStatus | "";
    archived?: boolean;
    tab?: InventoryTab;
    sku?: string;
    moveType?: MovementType | "";
  }) {
    void navigate({
      search: (prev) => {
        const next: InventorySearch = {
          ...prev,
          ...patch,
          status: patch.status === "" ? undefined : (patch.status ?? prev.status),
          moveType: patch.moveType === "" ? undefined : (patch.moveType ?? prev.moveType),
        };
        if (!next.search) delete next.search;
        if (!next.category) delete next.category;
        if (!next.status) delete next.status;
        if (!next.archived) delete next.archived;
        if (!next.tab || next.tab === "catalog") delete next.tab;
        if (!next.sku) delete next.sku;
        if (!next.moveType) delete next.moveType;
        return next;
      },
      replace: true,
    });
  }

  function openAddProduct() {
    setEditingProduct(null);
    setProductDialogOpen(true);
  }

  function openEditProduct(product: Product) {
    setEditingProduct(product);
    setProductDialogOpen(true);
  }

  function openStockAdjustment(
    product: Product | null,
    type: "receiving" | "restock" | "correction" = "receiving",
  ) {
    setAdjustTarget(product);
    setAdjustType(type);
    setAdjustDialogOpen(true);
  }

  function openProductHistory(sku: string) {
    updateSearchParams({ tab: "history", sku });
  }

  const hasActiveFilters = Boolean(search || category || status || archived);
  const attentionItems = [...alerts.sold_out_products, ...alerts.low_stock_products];
  const visibleAttentionItems = showAllAlerts ? attentionItems : attentionItems.slice(0, 6);
  const hasSoldOut = alerts.counts.sold_out > 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">Product Catalog &amp; Inventory</h1>
          <p className="text-sm text-muted-foreground">
            Manage products, categories, stock receiving, count corrections, and low-stock alerts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" onClick={() => setCategoryDialogOpen(true)}>
            <FolderKanban className="mr-1.5 size-4" />
            Manage Categories
          </Button>
          <Button
            variant="outline"
            disabled={products.length === 0}
            onClick={() =>
              openStockAdjustment(products.find((p) => p.is_active) ?? null, "receiving")
            }
          >
            <ArrowUpDown className="mr-1.5 size-4" />
            Record Stock Change
          </Button>
          <Button onClick={openAddProduct}>
            <PackagePlus className="mr-1.5 size-4" />
            Add Product
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card
          size="sm"
          className={cn(
            "cursor-pointer transition-all hover:ring-foreground/25",
            status === "" && tab === "catalog" && "ring-primary/40",
          )}
          onClick={() => updateSearchParams({ tab: "catalog", status: "" })}
        >
          <CardHeader className="pb-1">
            <CardDescription className="flex items-center justify-between">
              <span>Active Products</span>
              <span className="flex size-7 items-center justify-center rounded-md bg-primary/10 text-primary">
                <Package className="size-3.5" />
              </span>
            </CardDescription>
            <CardTitle className="text-2xl tabular-nums">{alerts.counts.total_active}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Across {categories.length} categor{categories.length === 1 ? "y" : "ies"}
          </CardContent>
        </Card>

        <Card
          size="sm"
          className={cn(
            "cursor-pointer transition-all hover:ring-emerald-500/40",
            status === "in_stock" && "ring-emerald-500/50",
          )}
          onClick={() =>
            updateSearchParams({
              tab: "catalog",
              status: status === "in_stock" ? "" : "in_stock",
            })
          }
        >
          <CardHeader className="pb-1">
            <CardDescription className="flex items-center justify-between">
              <span>In Stock</span>
              <span className="flex size-7 items-center justify-center rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="size-3.5" />
              </span>
            </CardDescription>
            <CardTitle className="text-2xl text-emerald-700 tabular-nums dark:text-emerald-400">
              {alerts.counts.in_stock}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">Above reorder threshold</CardContent>
        </Card>

        <Card
          size="sm"
          className={cn(
            "cursor-pointer transition-all hover:ring-amber-500/40",
            status === "low_stock" && "ring-amber-500/60",
          )}
          onClick={() =>
            updateSearchParams({
              tab: "catalog",
              status: status === "low_stock" ? "" : "low_stock",
            })
          }
        >
          <CardHeader className="pb-1">
            <CardDescription className="flex items-center justify-between">
              <span>Low Stock Alerts</span>
              <span className="flex size-7 items-center justify-center rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400">
                <AlertTriangle className="size-3.5" />
              </span>
            </CardDescription>
            <CardTitle className="text-2xl text-amber-700 tabular-nums dark:text-amber-400">
              {alerts.counts.low_stock}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">At or below alert threshold</CardContent>
        </Card>

        <Card
          size="sm"
          className={cn(
            "cursor-pointer transition-all hover:ring-destructive/40",
            status === "sold_out" && "ring-destructive/60",
          )}
          onClick={() =>
            updateSearchParams({
              tab: "catalog",
              status: status === "sold_out" ? "" : "sold_out",
            })
          }
        >
          <CardHeader className="pb-1">
            <CardDescription className="flex items-center justify-between">
              <span>Sold Out</span>
              <span className="flex size-7 items-center justify-center rounded-md bg-destructive/10 text-destructive">
                <PackageX className="size-3.5" />
              </span>
            </CardDescription>
            <CardTitle className="text-2xl text-destructive tabular-nums">
              {alerts.counts.sold_out}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">Zero units remaining</CardContent>
        </Card>
      </div>

      {attentionItems.length > 0 && (
        <Card
          className={cn(
            "border-l-4",
            hasSoldOut
              ? "border-l-destructive bg-destructive/[0.03]"
              : "border-l-amber-500 bg-amber-50/40 dark:bg-amber-950/20",
          )}
        >
          <CardHeader className="pb-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertTriangle
                  className={cn(
                    "size-4",
                    hasSoldOut ? "text-destructive" : "text-amber-600 dark:text-amber-400",
                  )}
                />
                <CardTitle className="text-base">
                  Attention Needed ({attentionItems.length})
                </CardTitle>
                <span className="text-xs text-muted-foreground">
                  {alerts.counts.sold_out} sold out · {alerts.counts.low_stock} low stock
                </span>
              </div>
              {attentionItems.length > 6 && (
                <Button
                  size="xs"
                  variant="ghost"
                  onClick={() => setShowAllAlerts((prev) => !prev)}
                >
                  {showAllAlerts ? "Show fewer" : `Show all (${attentionItems.length})`}
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {visibleAttentionItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-lg border bg-background px-3 py-2 text-xs shadow-2xs"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {item.sku}
                      </span>
                      <span className="truncate font-medium">{item.name}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <StockStatusBadge
                        status={item.stock_status}
                        stock={item.stock}
                        showQuantity
                      />
                      <span className="text-[11px] text-muted-foreground">
                        min {item.low_stock_threshold}
                      </span>
                    </div>
                  </div>
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={() => openStockAdjustment(item, "restock")}
                  >
                    Restock
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Tabs
        value={tab}
        onValueChange={(val) => updateSearchParams({ tab: val as InventoryTab })}
      >
        <TabsList>
          <TabsTrigger value="catalog">
            <Package className="size-3.5" />
            Catalog ({products.length})
          </TabsTrigger>
          <TabsTrigger value="history">
            <History className="size-3.5" />
            Stock History
          </TabsTrigger>
        </TabsList>

        <TabsContent value="catalog" className="mt-4">
          <Card>
            <CardHeader className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <CardTitle>Product Catalog</CardTitle>
                  <CardDescription>
                    Showing {products.length} item{products.length === 1 ? "" : "s"}
                    {hasActiveFilters ? " matching active filters" : " in active inventory"}
                  </CardDescription>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative w-64">
                    <Search className="pointer-events-none absolute top-2 left-2.5 size-4 text-muted-foreground" />
                    <Input
                      className="pr-8 pl-8"
                      value={search}
                      onChange={(e) => updateSearchParams({ search: e.target.value })}
                      placeholder="Search SKU, barcode, name..."
                    />
                    {search && (
                      <Button
                        type="button"
                        size="icon-xs"
                        variant="ghost"
                        className="absolute top-1 right-1"
                        onClick={() => updateSearchParams({ search: "" })}
                        title="Clear search"
                      >
                        <X className="size-3" />
                      </Button>
                    )}
                  </div>

                  <Select
                    value={category || "all"}
                    onValueChange={(val) =>
                      updateSearchParams({ category: val === "all" ? "" : val })
                    }
                  >
                    <SelectTrigger className="w-48">
                      <SelectValue placeholder="All categories" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All categories</SelectItem>
                      {categories.map((cat) => (
                        <SelectItem key={cat.id} value={cat.slug}>
                          {cat.name} ({cat.product_count})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <label className="flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs select-none hover:bg-muted/50">
                    <input
                      type="checkbox"
                      checked={archived}
                      onChange={(e) => updateSearchParams({ archived: e.target.checked })}
                      className="size-3.5 accent-primary"
                    />
                    <span>Show archived</span>
                  </label>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { value: "", label: "All", count: alerts.counts.total_active },
                      { value: "in_stock", label: "In stock", count: alerts.counts.in_stock },
                      { value: "low_stock", label: "Low stock", count: alerts.counts.low_stock },
                      { value: "sold_out", label: "Sold out", count: alerts.counts.sold_out },
                    ] as const
                  ).map((option) => (
                    <Button
                      key={option.value || "all"}
                      size="xs"
                      variant={status === option.value ? "default" : "outline"}
                      className="gap-1.5 tabular-nums"
                      onClick={() => updateSearchParams({ status: option.value })}
                    >
                      <span>{option.label}</span>
                      <span
                        className={cn(
                          "rounded-full px-1.5 py-0 text-[10px]",
                          status === option.value
                            ? "bg-primary-foreground/20 text-primary-foreground"
                            : "bg-muted text-muted-foreground",
                        )}
                      >
                        {option.count}
                      </span>
                    </Button>
                  ))}
                </div>

                {hasActiveFilters && (
                  <Button
                    size="xs"
                    variant="ghost"
                    onClick={() =>
                      updateSearchParams({
                        search: "",
                        category: "",
                        status: "",
                        archived: false,
                      })
                    }
                  >
                    <X className="mr-1 size-3" />
                    Reset filters
                  </Button>
                )}
              </div>
            </CardHeader>

            <CardContent>
              {(quickRestockMutation.error || archiveMutation.error) && (
                <p className="mb-3 rounded-md bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
                  {quickRestockMutation.error?.message || archiveMutation.error?.message}
                </p>
              )}

              {products.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-12 text-center">
                  <Package className="size-8 text-muted-foreground/60" />
                  <p className="text-sm font-medium">No products match the current filters</p>
                  <p className="text-xs text-muted-foreground">
                    Try adjusting your search query, category, or status filter.
                  </p>
                  {hasActiveFilters && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="mt-1"
                      onClick={() =>
                        updateSearchParams({
                          search: "",
                          category: "",
                          status: "",
                          archived: false,
                        })
                      }
                    >
                      Clear all filters
                    </Button>
                  )}
                </div>
              ) : (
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
                      <TableRow
                        key={product.id}
                        className={cn(!product.is_active && "opacity-60")}
                      >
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
                            <Button
                              size="xs"
                              variant="outline"
                              disabled={!product.is_active || quickRestockMutation.isPending}
                              onClick={() =>
                                quickRestockMutation.mutate({ product, quantity: 5 })
                              }
                              title="Quick restock +5 units"
                            >
                              <Plus className="mr-0.5 size-3" />5
                            </Button>
                            <Button
                              size="xs"
                              variant="outline"
                              onClick={() => openEditProduct(product)}
                            >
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
                                <DropdownMenuItem
                                  disabled={!product.is_active}
                                  onClick={() => openStockAdjustment(product, "receiving")}
                                >
                                  <Truck className="size-3.5" />
                                  Receive Delivery
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  disabled={!product.is_active}
                                  onClick={() => openStockAdjustment(product, "correction")}
                                >
                                  <SlidersHorizontal className="size-3.5" />
                                  Stock Correction
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => openProductHistory(product.sku)}>
                                  <History className="size-3.5" />
                                  View Stock History
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  variant={product.is_active ? "destructive" : "default"}
                                  onClick={() => archiveMutation.mutate(product)}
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
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="history" className="mt-4">
          <StockMovementsPanel
            skuFilter={historySku}
            onSkuFilterChange={(nextSku) => updateSearchParams({ sku: nextSku })}
            typeFilter={moveType}
            onTypeFilterChange={(nextType) => updateSearchParams({ moveType: nextType })}
          />
        </TabsContent>
      </Tabs>

      <ProductFormDialog
        open={productDialogOpen}
        onOpenChange={setProductDialogOpen}
        categories={categories}
        product={editingProduct}
      />

      <StockAdjustmentDialog
        open={adjustDialogOpen}
        onOpenChange={setAdjustDialogOpen}
        products={Array.from(
          new Map(
            [...products, ...attentionItems, ...(adjustTarget ? [adjustTarget] : [])]
              .filter((p) => p.is_active)
              .map((p) => [p.sku, p]),
          ).values(),
        )}
        initialProduct={adjustTarget}
        initialType={adjustType}
      />

      <CategoryManagerDialog
        open={categoryDialogOpen}
        onOpenChange={setCategoryDialogOpen}
        categories={categories}
      />
    </div>
  );
}
