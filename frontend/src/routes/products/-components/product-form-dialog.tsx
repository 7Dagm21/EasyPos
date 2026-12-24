import { PackagePlus, Pencil } from "lucide-react";
import { useEffect, useState } from "react";
import { StockStatusBadge } from "@/components/stock-status-badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { computeStockStatus } from "@/lib/stock-status";
import { useCreateProduct, useUpdateProduct } from "../-queries";
import { productCreateSchema, productUpdateSchema } from "../-schema";
import type { Category, Product } from "../-type";

interface ProductFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: Category[];
  product: Product | null;
}

export function ProductFormDialog({
  open,
  onOpenChange,
  categories,
  product,
}: ProductFormDialogProps) {
  const isEditing = product !== null;
  const createMutation = useCreateProduct();
  const updateMutation = useUpdateProduct();
  const saveMutation = isEditing ? updateMutation : createMutation;

  const [sku, setSku] = useState("");
  const [barcode, setBarcode] = useState("");
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [unitPrice, setUnitPrice] = useState("100.00");
  const [stock, setStock] = useState("10");
  const [threshold, setThreshold] = useState("5");
  const [isActive, setIsActive] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const errorMessage = formError ?? saveMutation.error?.message;

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    if (product) {
      setSku(product.sku);
      setBarcode(product.barcode || "");
      setName(product.name);
      setCategoryId(String(product.category.id));
      setUnitPrice(String(product.unit_price));
      setStock(String(product.stock));
      setThreshold(String(product.low_stock_threshold));
      setIsActive(product.is_active);
    } else {
      setSku("");
      setBarcode("");
      setName("");
      setCategoryId(categories[0] ? String(categories[0].id) : "");
      setUnitPrice("100.00");
      setStock("10");
      setThreshold("5");
      setIsActive(true);
    }
  }, [open, product, categories]);

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const values = {
      sku,
      barcode,
      name,
      category_id: categoryId,
      unit_price: unitPrice,
      stock,
      low_stock_threshold: threshold,
      is_active: isActive,
    };
    const onSuccess = () => onOpenChange(false);

    if (product) {
      const result = productUpdateSchema.safeParse(values);
      if (!result.success) {
        setFormError(result.error.issues[0].message);
        return;
      }
      setFormError(null);
      updateMutation.mutate({ sku: product.sku, input: result.data }, { onSuccess });
      return;
    }

    const result = productCreateSchema.safeParse(values);
    if (!result.success) {
      setFormError(result.error.issues[0].message);
      return;
    }
    setFormError(null);
    createMutation.mutate(result.data, { onSuccess });
  }

  const previewStatus = computeStockStatus(
    Number(stock) || 0,
    Number(threshold) || 0,
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-md bg-primary/10 text-primary">
              {isEditing ? <Pencil className="size-3.5" /> : <PackagePlus className="size-3.5" />}
            </span>
            <span>{isEditing ? `Edit ${product.sku}` : "Add New Product"}</span>
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update catalog details, pricing, category, or reorder threshold. Stock quantity changes are recorded via Stock Adjustments."
              : "Create a catalog item with SKU, optional barcode, category, and opening stock."}
          </DialogDescription>
        </DialogHeader>

        <Separator />

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="prod-form-sku" className="text-xs font-medium">
                SKU
              </label>
              <Input
                id="prod-form-sku"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="SKU-110"
                className="font-mono uppercase"
                disabled={isEditing}
                required
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="prod-form-barcode" className="text-xs font-medium">
                Barcode <span className="text-muted-foreground">(optional)</span>
              </label>
              <Input
                id="prod-form-barcode"
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                placeholder="6291000001103"
                className="font-mono"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="prod-form-name" className="text-xs font-medium">
              Product Name
            </label>
            <Input
              id="prod-form-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ethiopian Lentils (1kg)"
              required
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium">Category</label>
              <Select value={categoryId} onValueChange={setCategoryId}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((cat) => (
                    <SelectItem key={cat.id} value={String(cat.id)}>
                      {cat.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="prod-form-price" className="text-xs font-medium">
                Unit Price (ETB)
              </label>
              <Input
                id="prod-form-price"
                type="number"
                step="0.01"
                min="0.01"
                value={unitPrice}
                onChange={(e) => setUnitPrice(e.target.value)}
                className="tabular-nums"
                required
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {!isEditing && (
              <div className="space-y-1.5">
                <label htmlFor="prod-form-stock" className="text-xs font-medium">
                  Initial Stock
                </label>
                <Input
                  id="prod-form-stock"
                  type="number"
                  min="0"
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  className="tabular-nums"
                  required
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="prod-form-threshold" className="text-xs font-medium">
                Low-Stock Alert Threshold
              </label>
              <Input
                id="prod-form-threshold"
                type="number"
                min="0"
                value={threshold}
                onChange={(e) => setThreshold(e.target.value)}
                className="tabular-nums"
                required
              />
            </div>

            {isEditing && (
              <div className="space-y-1.5">
                <span className="text-xs font-medium">Catalog Visibility</span>
                <label className="flex h-8 cursor-pointer items-center justify-between rounded-lg border px-2.5 text-xs">
                  <span>{isActive ? "Active in catalog" : "Archived (hidden)"}</span>
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="size-4 rounded border-input accent-primary"
                  />
                </label>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between rounded-lg border bg-muted/40 px-3 py-2 text-xs">
            <span className="text-muted-foreground">
              {isEditing ? "Current stock status" : "Initial status preview"}
            </span>
            <StockStatusBadge
              status={isEditing && product ? product.stock_status : previewStatus}
              stock={isEditing && product ? product.stock : Number(stock) || 0}
              showQuantity
            />
          </div>

          {categories.length === 0 && (
            <p className="text-xs text-amber-700 dark:text-amber-400">
              Create at least one category in Manage Categories before adding a product.
            </p>
          )}

          {errorMessage && (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
              {errorMessage}
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saveMutation.isPending || !categoryId}>
              {saveMutation.isPending ? "Saving..." : isEditing ? "Save Changes" : "Create Product"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
