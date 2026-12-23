import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, PackagePlus, SlidersHorizontal, Truck } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { createStockMovement, type Product } from "@/api/client";
import { computeStockStatus, StockStatusBadge } from "@/components/inventory/StockStatusBadge";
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
import { cn } from "@/lib/utils";

type AdjustmentType = "receiving" | "restock" | "correction";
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
  const queryClient = useQueryClient();

  const [selectedSku, setSelectedSku] = useState("");
  const [movementType, setMovementType] = useState<AdjustmentType>(initialType);
  const [correctionMode, setCorrectionMode] = useState<CorrectionMode>("exact");
  const [quantity, setQuantity] = useState("10");
  const [newStock, setNewStock] = useState("0");
  const [quantityDelta, setQuantityDelta] = useState("0");
  const [reference, setReference] = useState("");
  const [reason, setReason] = useState("");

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

  const adjustMutation = useMutation({
    mutationFn: () => {
      if (!activeProduct) {
        throw new Error("Select a product first.");
      }
      if (movementType === "receiving" || movementType === "restock") {
        return createStockMovement({
          sku: activeProduct.sku,
          movement_type: movementType,
          quantity: Number(quantity),
          reference: reference.trim(),
          reason: reason.trim(),
        });
      }
      if (correctionMode === "exact") {
        return createStockMovement({
          sku: activeProduct.sku,
          movement_type: "correction",
          new_stock: Number(newStock),
          reference: reference.trim(),
          reason: reason.trim(),
        });
      }
      return createStockMovement({
        sku: activeProduct.sku,
        movement_type: "correction",
        quantity_delta: Number(quantityDelta),
        reference: reference.trim(),
        reason: reason.trim(),
      });
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["inventory"] }),
        queryClient.invalidateQueries({ queryKey: ["reconciliation"] }),
      ]);
      onOpenChange(false);
    },
  });

  function handleProductChange(sku: string) {
    setSelectedSku(sku);
    const next = products.find((p) => p.sku === sku);
    if (next) {
      setNewStock(String(next.stock));
    }
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    adjustMutation.mutate();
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

          {adjustMutation.error && (
            <p className="rounded-md bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
              {adjustMutation.error.message}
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
