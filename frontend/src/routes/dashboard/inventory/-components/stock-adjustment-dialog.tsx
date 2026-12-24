import { ArrowRight, PackagePlus, SlidersHorizontal, Truck } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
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
import { cn } from "@/lib/utils";
import type { Product } from "@/routes/dashboard/products/-type";
import { useCreateStockMovement } from "../-queries";
import { stockCountSchema, stockDeltaSchema, stockIncreaseSchema } from "../-schema";
import type { AdjustmentType } from "../-type";

type CorrectionMode = "exact" | "delta";

interface StockAdjustmentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  products: Product[];
  initialProduct: Product | null;
  initialType?: AdjustmentType;
}

const ADJUSTMENT_MODES: {
  value: AdjustmentType;
  label: string;
  subtitle: string;
  icon: typeof Truck;
}[] = [
  { value: "receiving", label: "Receiving", subtitle: "Supplier delivery", icon: Truck },
  { value: "restock", label: "Restock", subtitle: "Replenish shelf", icon: PackagePlus },
  { value: "correction", label: "Correction", subtitle: "Count / shrinkage", icon: SlidersHorizontal },
];

const QUICK_QUANTITIES = [5, 10, 25, 50];

export function StockAdjustmentDialog({
  open,
  onOpenChange,
  products,
  initialProduct,
  initialType = "receiving",
}: StockAdjustmentDialogProps) {
  const adjustMutation = useCreateStockMovement();

  const [selectedSku, setSelectedSku] = useState("");
  const [movementType, setMovementType] = useState<AdjustmentType>(initialType);
  const [correctionMode, setCorrectionMode] = useState<CorrectionMode>("exact");
  const [quantity, setQuantity] = useState("10");
  const [newStock, setNewStock] = useState("0");
  const [quantityDelta, setQuantityDelta] = useState("0");
  const [reference, setReference] = useState("");
  const [reason, setReason] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const errorMessage = formError ?? adjustMutation.error?.message;

  useEffect(() => {
    if (!open) return;
    const target = initialProduct ?? products[0] ?? null;
    setSelectedSku(target?.sku ?? "");
    setMovementType(initialType);
    setCorrectionMode("exact");
    setQuantity("10");
    setNewStock(String(target?.stock ?? 0));
    setQuantityDelta("0");
    setReference("");
    setReason("");
    setFormError(null);
  }, [open, initialProduct, initialType, products]);

  const activeProduct = useMemo(
    () => products.find((p) => p.sku === selectedSku) ?? null,
    [products, selectedSku],
  );

  const previewAfter = useMemo(() => {
    if (!activeProduct) return null;
    if (movementType === "receiving" || movementType === "restock") {
      const qty = Number(quantity);
      return Number.isFinite(qty) && qty > 0 ? activeProduct.stock + qty : activeProduct.stock;
    }
    if (correctionMode === "exact") {
      const val = Number(newStock);
      return Number.isFinite(val) ? val : activeProduct.stock;
    }
    const delta = Number(quantityDelta);
    return Number.isFinite(delta) ? activeProduct.stock + delta : activeProduct.stock;
  }, [activeProduct, movementType, correctionMode, quantity, newStock, quantityDelta]);

  function handleProductChange(sku: string) {
    setSelectedSku(sku);
    const next = products.find((p) => p.sku === sku);
    if (next) {
      setNewStock(String(next.stock));
    }
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const base = { sku: activeProduct?.sku ?? "", movement_type: movementType, reference, reason };
    const result =
      movementType !== "correction"
        ? stockIncreaseSchema.safeParse({ ...base, quantity })
        : correctionMode === "exact"
          ? stockCountSchema.safeParse({ ...base, new_stock: newStock })
          : stockDeltaSchema.safeParse({ ...base, quantity_delta: quantityDelta });
    if (!result.success) {
      setFormError(result.error.issues[0].message);
      return;
    }
    setFormError(null);
    adjustMutation.mutate(result.data, { onSuccess: () => onOpenChange(false) });
  }

  const isInvalidNegative = previewAfter !== null && previewAfter < 0;
  const previewAfterStatus =
    activeProduct && previewAfter !== null
      ? computeStockStatus(Math.max(0, previewAfter), activeProduct.low_stock_threshold)
      : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Record Stock Change</DialogTitle>
          <DialogDescription>
            Every receiving, restock, or count correction writes an immutable movement entry.
          </DialogDescription>
        </DialogHeader>

        <Separator />

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium">Product</label>
            <Select value={selectedSku} onValueChange={handleProductChange}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Choose product" />
              </SelectTrigger>
              <SelectContent>
                {products.map((p) => (
                  <SelectItem key={p.sku} value={p.sku}>
                    <span className="font-mono text-xs">{p.sku}</span>
                    <span>— {p.name}</span>
                    <span className="text-muted-foreground">({p.stock} on hand)</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-medium">Movement Type</span>
            <div className="grid grid-cols-3 gap-2">
              {ADJUSTMENT_MODES.map((mode) => {
                const Icon = mode.icon;
                const active = movementType === mode.value;
                return (
                  <button
                    key={mode.value}
                    type="button"
                    onClick={() => setMovementType(mode.value)}
                    className={cn(
                      "flex flex-col items-start gap-0.5 rounded-lg border p-2.5 text-left transition-colors",
                      active
                        ? "border-primary bg-primary/5 text-foreground ring-1 ring-primary/30"
                        : "border-border bg-background text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                    )}
                  >
                    <Icon className={cn("size-4", active && "text-primary")} />
                    <span className="mt-1 text-xs font-semibold text-foreground">{mode.label}</span>
                    <span className="text-[11px] text-muted-foreground">{mode.subtitle}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {movementType === "correction" ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-xs font-medium">Correction Mode</label>
                <Select
                  value={correctionMode}
                  onValueChange={(val) => setCorrectionMode(val as CorrectionMode)}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="exact">Set Exact Count</SelectItem>
                    <SelectItem value="delta">Adjust by +/- Delta</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="stock-adj-correction" className="text-xs font-medium">
                  {correctionMode === "exact" ? "Physical Count" : "Quantity Delta (+/-)"}
                </label>
                {correctionMode === "exact" ? (
                  <Input
                    id="stock-adj-correction"
                    type="number"
                    min="0"
                    value={newStock}
                    onChange={(e) => setNewStock(e.target.value)}
                    className="tabular-nums"
                    required
                  />
                ) : (
                  <Input
                    id="stock-adj-correction"
                    type="number"
                    value={quantityDelta}
                    onChange={(e) => setQuantityDelta(e.target.value)}
                    className="tabular-nums"
                    required
                  />
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="stock-adj-qty" className="text-xs font-medium">
                  Quantity Added
                </label>
                <div className="flex items-center gap-1">
                  {QUICK_QUANTITIES.map((preset) => (
                    <Button
                      key={preset}
                      type="button"
                      size="xs"
                      variant={quantity === String(preset) ? "default" : "outline"}
                      onClick={() => setQuantity(String(preset))}
                    >
                      +{preset}
                    </Button>
                  ))}
                </div>
              </div>
              <Input
                id="stock-adj-qty"
                type="number"
                min="1"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="tabular-nums"
                required
              />
            </div>
          )}

          {activeProduct && previewAfter !== null && previewAfterStatus && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/40 px-3 py-2.5 text-xs">
              <div className="flex items-center gap-2">
                <StockStatusBadge
                  status={activeProduct.stock_status}
                  stock={activeProduct.stock}
                  showQuantity
                />
                <ArrowRight className="size-3.5 text-muted-foreground" />
                {isInvalidNegative ? (
                  <span className="font-semibold text-destructive">
                    Invalid ({previewAfter})
                  </span>
                ) : (
                  <StockStatusBadge status={previewAfterStatus} stock={previewAfter} showQuantity />
                )}
              </div>
              <span className="text-[11px] text-muted-foreground">
                Threshold: &le; {activeProduct.low_stock_threshold}
              </span>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="stock-adj-ref" className="text-xs font-medium">
                Reference <span className="text-muted-foreground">(PO / Ticket)</span>
              </label>
              <Input
                id="stock-adj-ref"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="PO-2026-041"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="stock-adj-reason" className="text-xs font-medium">
                Reason / Note
              </label>
              <Input
                id="stock-adj-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={
                  movementType === "correction" ? "Required for audit trail" : "Supplier delivery"
                }
                required={movementType === "correction"}
              />
            </div>
          </div>

          {errorMessage && (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
              {errorMessage}
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={adjustMutation.isPending || !activeProduct || isInvalidNegative}
            >
              {adjustMutation.isPending ? "Recording..." : "Apply Stock Change"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
