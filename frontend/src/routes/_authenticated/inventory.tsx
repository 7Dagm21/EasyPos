import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { PackagePlus, Plus, Search } from "lucide-react";
import { createProduct, productsQueryOptions, updateProduct, type Product } from "@/api/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatMoney } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/inventory")({
  loader: ({ context: { queryClient } }) =>
    queryClient.ensureQueryData(productsQueryOptions()).catch(() => []),
  component: InventoryPage,
});

function InventoryPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [sku, setSku] = useState("");
  const [name, setName] = useState("");
  const [category, setCategory] = useState("General");
  const [unitPrice, setUnitPrice] = useState("100.00");
  const [stock, setStock] = useState("10");
  const [threshold, setThreshold] = useState("5");

  const { data: products = [], isPending, error } = useQuery(productsQueryOptions(search));

  const restockMutation = useMutation({
    mutationFn: ({ product, delta }: { product: Product; delta: number }) =>
      updateProduct(product.sku, { stock: product.stock + delta }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["inventory"] }),
        queryClient.invalidateQueries({ queryKey: ["reconciliation"] }),
      ]);
    },
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createProduct({
        sku: sku.trim().toUpperCase(),
        name: name.trim(),
        category: category.trim() || "General",
        unit_price: Number(unitPrice),
        stock: Number(stock),
        low_stock_threshold: Number(threshold),
      }),
    onSuccess: async () => {
      setSku("");
      setName("");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["inventory"] }),
        queryClient.invalidateQueries({ queryKey: ["reconciliation"] }),
      ]);
    },
  });

  function handleCreateProduct(event: React.FormEvent) {
    event.preventDefault();
    createMutation.mutate();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Inventory Management</h1>
        <p className="text-sm text-muted-foreground">
          Monitor stock levels, restock low-inventory SKUs, and register new products.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>Active Catalog</CardTitle>
                <CardDescription>{products.length} product(s) shown</CardDescription>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  className="pl-9"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter SKU, name, category..."
                />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {error && <p className="mb-3 text-sm text-destructive">{error.message}</p>}
            {restockMutation.error && (
              <p className="mb-3 text-sm text-destructive">{restockMutation.error.message}</p>
            )}

            {isPending ? (
              <p className="text-sm text-muted-foreground">Loading inventory...</p>
            ) : products.length === 0 ? (
              <p className="text-sm text-muted-foreground">No products found.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>SKU</TableHead>
                    <TableHead>Product</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead className="text-right">Price</TableHead>
                    <TableHead className="text-right">Stock</TableHead>
                    <TableHead className="text-right">Quick Restock</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {products.map((product) => {
                    const isLow = product.stock <= product.low_stock_threshold;
                    return (
                      <TableRow key={product.id}>
                        <TableCell className="font-mono text-xs">{product.sku}</TableCell>
                        <TableCell className="font-medium">{product.name}</TableCell>
                        <TableCell>{product.category}</TableCell>
                        <TableCell className="text-right">{formatMoney(product.unit_price)}</TableCell>
                        <TableCell className="text-right">
                          <Badge
                            variant={
                              product.stock === 0 ? "destructive" : isLow ? "secondary" : "outline"
                            }
                          >
                            {product.stock}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={restockMutation.isPending}
                              onClick={() => restockMutation.mutate({ product, delta: 5 })}
                            >
                              <Plus className="mr-1 h-3 w-3" />5
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={restockMutation.isPending}
                              onClick={() => restockMutation.mutate({ product, delta: 10 })}
                            >
                              <Plus className="mr-1 h-3 w-3" />
                              10
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <PackagePlus className="h-5 w-5" />
              Add New Product
            </CardTitle>
            <CardDescription>Create a new SKU directly in PostgreSQL/SQLite inventory.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateProduct} className="space-y-3">
              <div className="space-y-1">
                <label htmlFor="prod-sku" className="text-xs font-medium">
                  SKU
                </label>
                <Input
                  id="prod-sku"
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  placeholder="SKU-109"
                  required
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="prod-name" className="text-xs font-medium">
                  Product Name
                </label>
                <Input
                  id="prod-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ethiopian Lentils (1kg)"
                  required
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="prod-cat" className="text-xs font-medium">
                  Category
                </label>
                <Input
                  id="prod-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="Staples"
                  required
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1">
                  <label htmlFor="prod-price" className="text-xs font-medium">
                    Price (ETB)
                  </label>
                  <Input
                    id="prod-price"
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={unitPrice}
                    onChange={(e) => setUnitPrice(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="prod-stock" className="text-xs font-medium">
                    Stock
                  </label>
                  <Input
                    id="prod-stock"
                    type="number"
                    min="0"
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="prod-thresh" className="text-xs font-medium">
                    Alert At
                  </label>
                  <Input
                    id="prod-thresh"
                    type="number"
                    min="0"
                    value={threshold}
                    onChange={(e) => setThreshold(e.target.value)}
                    required
                  />
                </div>
              </div>

              {createMutation.error && (
                <p className="text-sm font-medium text-destructive">{createMutation.error.message}</p>
              )}

              <Button type="submit" className="w-full" disabled={createMutation.isPending}>
                {createMutation.isPending ? "Saving..." : "Create Product"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
