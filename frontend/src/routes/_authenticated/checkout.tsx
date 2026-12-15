import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Minus, Plus, ReceiptText, Search, ShoppingCart, Trash2 } from "lucide-react";
import {
  productsQueryOptions,
  submitCheckout,
  type PaymentMethod,
  type Product,
  type Sale,
} from "@/api/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatMoney } from "@/lib/utils";

interface CartLine {
  product: Product;
  quantity: number;
}

const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: "cash", label: "Cash" },
  { value: "card", label: "Card" },
  { value: "mobile", label: "Mobile" },
];

export const Route = createFileRoute("/_authenticated/checkout")({
  loader: ({ context: { queryClient } }) =>
    queryClient.ensureQueryData(productsQueryOptions()).catch(() => []),
  component: CheckoutPage,
});

function CheckoutPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<Record<string, CartLine>>({});
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [lastReceipt, setLastReceipt] = useState<Sale | null>(null);

  const { data: products = [], isPending, error } = useQuery(productsQueryOptions(search));

  const cartLines = useMemo(() => Object.values(cart), [cart]);
  const cartTotal = useMemo(
    () => cartLines.reduce((sum, line) => sum + line.product.unit_price * line.quantity, 0),
    [cartLines],
  );

  const checkoutMutation = useMutation({
    mutationFn: () =>
      submitCheckout({
        items: cartLines.map((line) => ({
          sku: line.product.sku,
          quantity: line.quantity,
        })),
        payment_method: paymentMethod,
      }),
    onSuccess: async (sale) => {
      setLastReceipt(sale);
      setCart({});
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["inventory"] }),
        queryClient.invalidateQueries({ queryKey: ["sales"] }),
        queryClient.invalidateQueries({ queryKey: ["reconciliation"] }),
      ]);
    },
  });

  function addToCart(product: Product) {
    setCart((prev) => {
      const existing = prev[product.sku];
      const nextQty = existing ? existing.quantity + 1 : 1;
      if (nextQty > product.stock) {
        return prev;
      }
      return {
        ...prev,
        [product.sku]: {
          product,
          quantity: nextQty,
        },
      };
    });
  }

  function updateQuantity(sku: string, delta: number) {
    setCart((prev) => {
      const existing = prev[sku];
      if (!existing) {
        return prev;
      }
      const nextQty = existing.quantity + delta;
      if (nextQty <= 0) {
        const next = { ...prev };
        delete next[sku];
        return next;
      }
      if (nextQty > existing.product.stock) {
        return prev;
      }
      return {
        ...prev,
        [sku]: { ...existing, quantity: nextQty },
      };
    });
  }

  function removeFromCart(sku: string) {
    setCart((prev) => {
      const next = { ...prev };
      delete next[sku];
      return next;
    });
  }

  function handleSubmitCheckout(event: React.FormEvent) {
    event.preventDefault();
    if (cartLines.length === 0) {
      return;
    }
    checkoutMutation.mutate();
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
            <div className="grid gap-3 sm:grid-cols-2">
              {products.map((product) => {
                const inCartQty = cart[product.sku]?.quantity ?? 0;
                const remaining = product.stock - inCartQty;
                const isDisabled = product.stock <= 0 || remaining <= 0;

                return (
                  <Card key={product.id} className="flex flex-col justify-between">
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-mono text-xs text-muted-foreground">{product.sku}</p>
                          <CardTitle className="mt-0.5 text-base">{product.name}</CardTitle>
                          <CardDescription>{product.category}</CardDescription>
                        </div>
                        <Badge
                          variant={
                            product.stock === 0
                              ? "destructive"
                              : product.stock <= product.low_stock_threshold
                                ? "secondary"
                                : "outline"
                          }
                        >
                          {product.stock} in stock
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="flex items-center justify-between pt-0">
                      <span className="text-base font-semibold">{formatMoney(product.unit_price)}</span>
                      <Button
                        type="button"
                        size="sm"
                        disabled={isDisabled}
                        onClick={() => addToCart(product)}
                      >
                        <Plus className="mr-1 h-4 w-4" />
                        {inCartQty > 0 ? `Add (${inCartQty} in cart)` : "Add"}
                      </Button>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShoppingCart className="h-5 w-5" />
                Current Cart
              </CardTitle>
              <CardDescription>
                {cartLines.length === 0
                  ? "Select items from the catalog to begin."
                  : `${cartLines.reduce((sum, l) => sum + l.quantity, 0)} unit(s) ready`}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmitCheckout} className="space-y-4">
                {cartLines.length > 0 && (
                  <div className="divide-y rounded-md border">
                    {cartLines.map(({ product, quantity }) => (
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
                            onClick={() => updateQuantity(product.sku, -1)}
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
                            onClick={() => updateQuantity(product.sku, 1)}
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 text-destructive"
                            onClick={() => removeFromCart(product.sku)}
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
                        onClick={() => setPaymentMethod(option.value)}
                      >
                        {option.label}
                      </Button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between border-t pt-3 text-base font-semibold">
                  <span>Total</span>
                  <span>{formatMoney(cartTotal)}</span>
                </div>

                {checkoutMutation.error && (
                  <p className="text-sm font-medium text-destructive">{checkoutMutation.error.message}</p>
                )}

                <Button
                  type="submit"
                  className="w-full"
                  disabled={cartLines.length === 0 || checkoutMutation.isPending}
                >
                  {checkoutMutation.isPending ? "Processing Sale..." : "Complete Checkout"}
                </Button>
              </form>
            </CardContent>
          </Card>

          {lastReceipt && (
            <Card className="border-primary/40 bg-muted/20">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <ReceiptText className="h-4 w-4" />
                  Receipt Issued
                </CardTitle>
                <CardDescription className="font-mono text-xs">{lastReceipt.receipt_number}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                <div className="flex justify-between text-muted-foreground">
                  <span>Cashier: {lastReceipt.cashier_username}</span>
                  <span className="uppercase">{lastReceipt.payment_method}</span>
                </div>
                <div className="divide-y border-y py-1">
                  {lastReceipt.items.map((item) => (
                    <div key={item.sku} className="flex justify-between py-1">
                      <span>
                        {item.name} x{item.quantity}
                      </span>
                      <span>{formatMoney(item.subtotal, lastReceipt.currency)}</span>
                    </div>
                  ))}
                </div>
                <div className="flex justify-between text-sm font-semibold">
                  <span>Paid</span>
                  <span>{formatMoney(lastReceipt.total, lastReceipt.currency)}</span>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
