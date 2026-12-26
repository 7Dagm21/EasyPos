import { Minus, Plus, ShoppingCart, Trash2 } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { FormField } from "@/components/form-field";
import { FormStatus } from "@/components/form-status";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PAYMENT_METHODS } from "@/lib/payment-methods";
import { useForm } from "@/lib/use-form";
import { formatMoney } from "@/lib/utils";
import { checkoutSchema } from "../-schema";
import type { CartLine, CheckoutInput } from "../-type";
import type { Cart } from "../-use-cart";

interface CartPanelProps {
  cart: Cart;
  onCheckout: (input: CheckoutInput) => Promise<unknown>;
}

export function CartPanel({ cart, onCheckout }: CartPanelProps) {
  const form = useForm({
    schema: checkoutSchema,
    initialValues: { customer_name: "", payment_method: "cash" },
    onSubmit: (details) =>
      onCheckout({
        ...details,
        items: cart.lines.map(({ product, quantity }) => ({ sku: product.sku, quantity })),
      }),
  });
  const isEmpty = cart.lines.length === 0;
  const isOverStock = cart.lines.some(({ product, quantity }) => quantity > product.stock);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Cart</CardTitle>
      </CardHeader>
      <CardContent>
        {isEmpty ? (
          <EmptyState
            icon={ShoppingCart}
            title="The cart is empty"
            description="Scan a barcode or add a product."
          />
        ) : (
          <form onSubmit={form.handleSubmit} className="space-y-4" noValidate>
            <ul className="-mx-1 divide-y px-1 lg:max-h-[38svh] lg:overflow-y-auto">
              {cart.lines.map((line) => (
                <CartRow
                  key={line.product.id}
                  line={line}
                  disabled={form.isSubmitting}
                  onChange={(quantity) => cart.setQuantity(line.product, quantity)}
                />
              ))}
            </ul>
            <FormField
              {...form.field("customer_name")}
              label="Customer name (optional)"
              autoComplete="off"
              // Pressing Enter here, or scanning by mistake, must not take the payment.
              onKeyDown={(event) => event.key === "Enter" && event.preventDefault()}
            />
            <div className="space-y-1.5">
              <p id="payment-method" className="text-sm font-medium">
                Payment method
              </p>
              <div
                role="group"
                aria-labelledby="payment-method"
                className="grid grid-cols-[1fr_1fr_auto] gap-2"
              >
                {PAYMENT_METHODS.map(({ value, label }) => (
                  <Button
                    key={value}
                    type="button"
                    variant={form.values.payment_method === value ? "default" : "outline"}
                    aria-pressed={form.values.payment_method === value}
                    onClick={() => form.setValue("payment_method", value)}
                  >
                    {label}
                  </Button>
                ))}
              </div>
            </div>
            <div className="flex items-baseline justify-between gap-2 border-t pt-4">
              <span className="font-medium">Total</span>
              <span className="text-xl font-semibold tabular-nums">{formatMoney(cart.total)}</span>
            </div>
            <FormStatus
              error={
                form.formError ??
                (isOverStock ? "Lower the quantities marked above before charging." : undefined)
              }
            />
            <Button
              type="submit"
              size="lg"
              className="h-12 w-full text-base"
              disabled={isOverStock}
              isBusy={form.isSubmitting}
            >
              {form.isSubmitting ? "Saving the sale..." : `Charge ${formatMoney(cart.total)}`}
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}

interface CartRowProps {
  line: CartLine;
  disabled: boolean;
  onChange: (quantity: number) => void;
}

function CartRow({ line: { product, quantity }, disabled, onChange }: CartRowProps) {
  return (
    <li className="space-y-2 py-3 first:pt-0">
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 font-medium break-words">{product.name}</p>
        <p className="shrink-0 font-medium tabular-nums">
          {formatMoney(product.unit_price * quantity)}
        </p>
      </div>
      <div className="flex items-center gap-1">
        <p className="mr-auto text-sm text-muted-foreground tabular-nums">
          {formatMoney(product.unit_price)} each
        </p>
        <Button
          type="button"
          size="icon-sm"
          variant="outline"
          disabled={disabled}
          aria-label={`One less ${product.name}`}
          onClick={() => onChange(quantity - 1)}
        >
          <Minus />
        </Button>
        <span className="w-8 text-center font-medium tabular-nums">{quantity}</span>
        <Button
          type="button"
          size="icon-sm"
          variant="outline"
          disabled={disabled || quantity >= product.stock}
          aria-label={`One more ${product.name}`}
          onClick={() => onChange(quantity + 1)}
        >
          <Plus />
        </Button>
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          disabled={disabled}
          aria-label={`Remove ${product.name}`}
          onClick={() => onChange(0)}
        >
          <Trash2 />
        </Button>
      </div>
      {quantity > product.stock && (
        <p role="alert" className="text-sm text-destructive">
          {product.stock > 0 ? `Only ${product.stock} left in stock.` : "No longer available."}
        </p>
      )}
    </li>
  );
}
