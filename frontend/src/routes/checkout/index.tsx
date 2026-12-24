import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { productsQueryOptions } from "@/routes/products/-queries";
import { CartPanel } from "./-components/cart-panel";
import { ProductGrid } from "./-components/product-grid";
import { ReceiptCard } from "./-components/receipt-card";
import { useCheckout } from "./-queries";
import { checkoutSchema } from "./-schema";
import type { PaymentMethod, Sale } from "./-type";
import { useCart } from "./-use-cart";

export const Route = createFileRoute("/checkout/")({
  loader: ({ context: { queryClient } }) =>
    queryClient.query({ ...productsQueryOptions(), staleTime: "static" }).catch(() => []),
  component: CheckoutPage,
});

function CheckoutPage() {
  const [search, setSearch] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [lastReceipt, setLastReceipt] = useState<Sale | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const cart = useCart();
  const checkoutMutation = useCheckout();

  const { data: products = [], isPending, error } = useQuery(productsQueryOptions({ search }));

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const result = checkoutSchema.safeParse({
      items: cart.lines.map((line) => ({ sku: line.product.sku, quantity: line.quantity })),
      payment_method: paymentMethod,
    });
    if (!result.success) {
      setFormError(result.error.issues[0].message);
      return;
    }
    setFormError(null);
    checkoutMutation.mutate(result.data, {
      onSuccess: (sale) => {
        setLastReceipt(sale);
        cart.clearCart();
      },
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">POS Checkout Terminal</h1>
        <p className="text-sm text-muted-foreground">
          Select products to build a cart. Stock is validated and decremented atomically on checkout.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              className="pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search products by SKU, name, or category..."
            />
          </div>

          {error && <p className="text-sm text-destructive">{error.message}</p>}

          {isPending ? (
            <p className="text-sm text-muted-foreground">Loading catalog...</p>
          ) : products.length === 0 ? (
            <Card>
              <CardContent className="pt-6 text-sm text-muted-foreground">
                No active products match your search.
              </CardContent>
            </Card>
          ) : (
            <ProductGrid products={products} quantities={cart.quantities} onAdd={cart.addToCart} />
          )}
        </div>

        <div className="space-y-4">
          <CartPanel
            lines={cart.lines}
            total={cart.total}
            paymentMethod={paymentMethod}
            isPending={checkoutMutation.isPending}
            errorMessage={formError ?? checkoutMutation.error?.message}
            onQuantityChange={cart.updateQuantity}
            onRemove={cart.removeFromCart}
            onPaymentMethodChange={setPaymentMethod}
            onSubmit={handleSubmit}
          />

          {lastReceipt && <ReceiptCard sale={lastReceipt} />}
        </div>
      </div>
    </div>
  );
}
