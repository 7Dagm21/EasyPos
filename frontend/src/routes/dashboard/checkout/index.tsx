import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ShoppingCart } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ErrorState } from "@/components/error-state";
import { FormStatus } from "@/components/form-status";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { Sale } from "@/lib/sale";
import { formatMoney } from "@/lib/utils";
import { productsQueryOptions } from "@/routes/dashboard/products/-queries";
import { currentShiftQueryOptions } from "@/routes/dashboard/shifts/-queries";
import { CartPanel } from "./-components/cart-panel";
import { ProductPicker } from "./-components/product-picker";
import { ReceiptCard } from "./-components/receipt-card";
import { useCheckout } from "./-queries";
import { checkoutSearchSchema } from "./-schema";
import { useCart } from "./-use-cart";

export const Route = createFileRoute("/dashboard/checkout/")({
  validateSearch: checkoutSearchSchema,
  component: CheckoutPage,
});

function CheckoutPage() {
  // Other cashiers are selling too, so keep prices and stock current while the page is open.
  const { data: products, error, refetch } = useQuery({
    ...productsQueryOptions(),
    refetchInterval: 30_000,
  });
  const { data: shift } = useQuery(currentShiftQueryOptions());
  const cart = useCart(products);
  const checkout = useCheckout();
  const [receipt, setReceipt] = useState<Sale | null>(null);
  const cartRef = useRef<HTMLDivElement>(null);
  const navigate = Route.useNavigate();
  const { product: linkedId } = Route.useSearch();
  const [linkError, setLinkError] = useState<string>();

  // Opened from a product's public page: put that product in the cart, once.
  useEffect(() => {
    if (!linkedId || !products) {
      return;
    }
    const linked = products.find(({ id }) => id === linkedId);
    if (linked && linked.stock > 0) {
      cart.setQuantity(linked, 1);
    } else {
      setLinkError(linked ? `${linked.name} is sold out.` : "That product isn't sold in this store.");
    }
    // Out of the address, so reloading the page doesn't add it again.
    void navigate({ search: {}, replace: true });
  }, [linkedId, products]);

  return (
    <div className="space-y-6">
      <div className="print:hidden">
        <PageHeader
          title="Point of sale (Checkout)"
          description="Scan or add products, then take payment."
        />
      </div>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-4 print:hidden">
          <FormStatus error={linkError} />
          {products ? (
            <ProductPicker
              // A new sale starts with an empty, focused search field.
              key={receipt?.id}
              products={products}
              cart={cart}
              disabled={checkout.isPending}
              onAdd={(product) => {
                setLinkError(undefined);
                cart.setQuantity(product, cart.quantityOf(product) + 1);
              }}
            />
          ) : error ? (
            <ErrorState
              title="Couldn't load products"
              message={error.message}
              onRetry={() => void refetch()}
            />
          ) : (
            <Skeleton className="h-96 rounded-2xl" />
          )}
          {/* On phones the cart is below the products. */}
          {cart.units > 0 && (
            <Button
              size="lg"
              className="sticky bottom-4 h-12 w-full justify-between text-base shadow-lg lg:hidden"
              onClick={() => cartRef.current?.scrollIntoView({ behavior: "smooth" })}
            >
              <span className="flex items-center gap-2">
                <ShoppingCart />
                View cart ({cart.units})
              </span>
              <span className="tabular-nums">{formatMoney(cart.total)}</span>
            </Button>
          )}
        </div>
        <div ref={cartRef} className="scroll-mt-24 space-y-4 lg:sticky lg:top-24">
          {shift === null && (
            <p className="text-sm text-muted-foreground print:hidden">
              You have no open shift, so cash sales aren&apos;t tracked.{" "}
              <Link
                to="/dashboard/shifts"
                className="font-medium text-primary underline-offset-4 hover:underline"
              >
                Open a shift
              </Link>
            </p>
          )}
          {receipt && cart.units === 0 ? (
            <ReceiptCard sale={receipt} onNewSale={() => setReceipt(null)} />
          ) : (
            <CartPanel
              cart={cart}
              onCheckout={async (input) => {
                setReceipt(await checkout.mutateAsync(input));
                cart.clear();
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
