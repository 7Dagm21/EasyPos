import { ArrowRight } from "lucide-react";
import type { z } from "zod";
import { FormField } from "@/components/form-field";
import { FormStatus } from "@/components/form-status";
import { SelectField } from "@/components/select-field";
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
import { computeStockStatus } from "@/lib/stock-status";
import { useForm } from "@/lib/use-form";
import type { Product } from "@/routes/dashboard/products/-type";
import { useChangeStock } from "../-queries";
import { stockChangeSchema } from "../-schema";
import type { StockAction } from "../-type";

const ACTIONS: readonly { value: StockAction; label: string }[] = [
  { value: "receive", label: "A delivery arrived" },
  { value: "restock", label: "I added units" },
  { value: "remove", label: "Units were damaged, lost, or expired" },
  { value: "count", label: "I counted the shelf" },
];

const AMOUNT_LABELS: Record<StockAction, string> = {
  receive: "Units received",
  restock: "Units added",
  remove: "Units to remove",
  count: "Units counted",
};

function stockAfter(stock: number, action: StockAction, amount: number): number {
  switch (action) {
    case "count":
      return amount;
    case "remove":
      return stock - amount;
    default:
      return stock + amount;
  }
}

interface ChangeStockDialogProps {
  product: Product;
  onClose: () => void;
  onSaved: (stock: number) => void;
}

export function ChangeStockDialog({ product, onClose, onSaved }: ChangeStockDialogProps) {
  const change = useChangeStock(product.sku);
  const initialValues: z.input<typeof stockChangeSchema> = {
    action: "receive",
    amount: "",
    reference: "",
    reason: "",
  };
  const form = useForm({
    schema: stockChangeSchema,
    initialValues,
    onSubmit: async (input) => {
      const { stock_after } = await change.mutateAsync(input);
      onSaved(stock_after);
    },
  });
  const { action, amount } = form.values;
  const isCorrection = action === "remove" || action === "count";
  const after = stockAfter(product.stock, action, Number(amount));
  const hasPreview = amount.trim() !== "" && Number.isInteger(after) && after >= 0;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Update stock</DialogTitle>
          <DialogDescription>
            {product.name} ({product.sku})
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={form.handleSubmit} className="space-y-4" noValidate>
          <SelectField
            id="action"
            label="What happened?"
            options={ACTIONS}
            value={action}
            onChange={(value) => form.setValue("action", value)}
          />
          <FormField
            {...form.field("amount")}
            label={AMOUNT_LABELS[action]}
            type="number"
            inputMode="numeric"
            min="0"
            autoFocus
          />
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            Stock
            <StockStatusBadge status={product.stock_status} stock={product.stock} showQuantity />
            {hasPreview && (
              <>
                <ArrowRight className="size-4" aria-label="becomes" />
                <StockStatusBadge
                  status={computeStockStatus(after, product.low_stock_threshold)}
                  stock={after}
                  showQuantity
                />
              </>
            )}
          </div>
          <FormField
            {...form.field("reason")}
            label={isCorrection ? "Reason" : "Note (optional)"}
            autoComplete="off"
          />
          {!isCorrection && (
            <FormField
              {...form.field("reference")}
              label="Delivery or order number (optional)"
              autoComplete="off"
            />
          )}
          <FormStatus error={form.formError} />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={form.isSubmitting}>
              {form.isSubmitting ? "Saving..." : "Update stock"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
