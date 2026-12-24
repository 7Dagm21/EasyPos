import { Minus, Plus, ShoppingCart, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatMoney } from "@/lib/utils";
import type { CartLine, PaymentMethod } from "../-type";

const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: "cash", label: "Cash" },
  { value: "card", label: "Card" },
  { value: "mobile", label: "Mobile" },
];

interface CartPanelProps {
  lines: CartLine[];
  total: number;
  paymentMethod: PaymentMethod;
  isPending: boolean;
  errorMessage?: string;
  onQuantityChange: (sku: string, delta: number) => void;
  onRemove: (sku: string) => void;
  onPaymentMethodChange: (method: PaymentMethod) => void;
  onSubmit: (event: React.FormEvent) => void;
}

export function CartPanel({
  lines,
  total,
  paymentMethod,
  isPending,
  errorMessage,
  onQuantityChange,
  onRemove,
  onPaymentMethodChange,
  onSubmit,
}: CartPanelProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShoppingCart className="h-5 w-5" />
          Current Cart
        </CardTitle>
        <CardDescription>
          {lines.length === 0
            ? "Select items from the catalog to begin."
            : `${lines.reduce((sum, l) => sum + l.quantity, 0)} unit(s) ready`}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="space-y-4">
          {lines.length > 0 && (
            <div className="divide-y rounded-md border">
              {lines.map(({ product, quantity }) => (
                <div key={product.sku} className="flex items-center justify-between gap-2 p-3 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{product.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatMoney(product.unit_price)} each
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      size="icon"
                      variant="outline"
                      className="h-7 w-7"
                      onClick={() => onQuantityChange(product.sku, -1)}
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </Button>
                    <span className="w-7 text-center font-medium">{quantity}</span>
                    <Button
                      type="button"
                      size="icon"
                      variant="outline"
                      className="h-7 w-7"
                      disabled={quantity >= product.stock}
                      onClick={() => onQuantityChange(product.sku, 1)}
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7 text-destructive"
                      onClick={() => onRemove(product.sku)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-1.5">
            <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Payment Method
            </span>
            <div className="grid grid-cols-3 gap-2">
              {PAYMENT_METHODS.map((option) => (
                <Button
                  key={option.value}
                  type="button"
                  size="sm"
                  variant={paymentMethod === option.value ? "default" : "outline"}
                  onClick={() => onPaymentMethodChange(option.value)}
                >
                  {option.label}
                </Button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between border-t pt-3 text-base font-semibold">
            <span>Total</span>
            <span>{formatMoney(total)}</span>
          </div>

          {errorMessage && (
            <p className="text-sm font-medium text-destructive">{errorMessage}</p>
          )}

          <Button
            type="submit"
            className="w-full"
            disabled={lines.length === 0 || isPending}
          >
            {isPending ? "Processing Sale..." : "Complete Checkout"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
