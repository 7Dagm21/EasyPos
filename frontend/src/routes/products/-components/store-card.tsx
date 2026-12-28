import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { Mail, MapPin, Phone, ShoppingCart, Store } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import { FormStatus } from "@/components/form-status";
import { StockStatusBadge } from "@/components/stock-status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { queryKeys } from "@/lib/query-keys";
import { formatMoney } from "@/lib/utils";
import { useOpenWorkspace, workspacesQueryOptions } from "@/routes/settings/-queries";
import type { CatalogProduct, CatalogProductDetails, CatalogStoreDetails } from "../-type";

/** What the product costs, whether it is available, and the store that sells it. */
export function StoreCard({ product }: { product: CatalogProductDetails }) {
  const { store } = product;
  return (
    <Card>
      <CardContent className="space-y-5">
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">{product.category}</p>
          <h1 className="text-2xl font-semibold tracking-tight break-words">{product.name}</h1>
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-2xl font-semibold tabular-nums">{formatMoney(product.unit_price)}</p>
            <StockStatusBadge status={product.stock_status} />
          </div>
        </div>
        <CheckoutAction product={product} />
        <div className="space-y-4 border-t pt-5">
          <h2 className="font-medium">Where to find it</h2>
          <div className="flex items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
              <Store className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="font-medium break-words">{store.name}</p>
              <Link to="/products" search={{ store: store.id }} className={LINK_CLASS}>
                See all its products
              </Link>
            </div>
          </div>
          <ContactDetails store={store} />
        </div>
      </CardContent>
    </Card>
  );
}

const LINK_CLASS = "text-sm text-primary underline-offset-4 hover:underline";

function ContactDetails({ store }: { store: CatalogStoreDetails }) {
  const { isAuthenticated } = useAuth();
  const { data: stores } = useQuery({ ...workspacesQueryOptions(), enabled: isAuthenticated });
  const isOwner = stores?.some(({ id, role }) => id === store.id && role === "owner");
  const contacts = [
    {
      icon: MapPin,
      label: "Address",
      text: store.address,
      href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(store.address)}`,
    },
    { icon: Phone, label: "Phone", text: store.phone, href: `tel:${store.phone}` },
    { icon: Mail, label: "Email", text: store.email, href: `mailto:${store.email}` },
  ].filter(({ text }) => text);

  if (contacts.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        This store hasn&apos;t added its contact details yet.{" "}
        {isOwner && (
          <Link
            to="/settings/workspaces/$workspaceId"
            params={{ workspaceId: String(store.id) }}
            className={LINK_CLASS}
          >
            Add them
          </Link>
        )}
      </p>
    );
  }
  return (
    <ul className="space-y-3 text-sm">
      {contacts.map(({ icon: Icon, label, text, href }) => (
        <li key={label} className="flex gap-3">
          <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <a
            href={href}
            aria-label={`${label}: ${text}`}
            // The map opens next to the product. Calls and emails open their own app.
            {...(label === "Address" && { target: "_blank", rel: "noreferrer" })}
            className="min-w-0 break-words underline-offset-4 hover:text-primary hover:underline"
          >
            {text}
          </a>
        </li>
      ))}
    </ul>
  );
}

function CheckoutAction({ product }: { product: CatalogProduct }) {
  const { id, store } = product;
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const stores = useQuery({ ...workspacesQueryOptions(), enabled: isAuthenticated });
  const open = useOpenWorkspace();

  if (!isAuthenticated) {
    return (
      <div className="space-y-2">
        <Button className="w-full" asChild>
          <Link to="/login" search={{ redirect: `/products/${id}` }}>
            <ShoppingCart />
            Sign in to check out
          </Link>
        </Button>
        <p className="text-sm text-muted-foreground">Checkout is for the store&apos;s team.</p>
      </div>
    );
  }
  if (stores.error) {
    return <FormStatus error={stores.error.message} />;
  }
  if (!stores.data) {
    return (
      <Button className="w-full" disabled>
        <ShoppingCart />
        Go to checkout
      </Button>
    );
  }
  const own = stores.data.find((workspace) => workspace.id === store.id);
  if (!own) {
    return (
      <p className="text-sm text-muted-foreground">
        Only {store.name}&apos;s team can check it out, and you aren&apos;t in it.
      </p>
    );
  }

  async function handleCheckout(isOpen: boolean) {
    if (!isOpen) {
      await open.mutateAsync(store.id);
      // The checkout must not look for the product in the store that was open before.
      queryClient.removeQueries({ queryKey: queryKeys.products });
    }
    await navigate({ to: "/dashboard/checkout", search: { product: id } });
  }

  const isSoldOut = product.stock_status === "sold_out";
  return (
    <div className="space-y-2">
      <Button
        className="w-full"
        disabled={isSoldOut}
        isBusy={open.isPending}
        // A failure is shown below.
        onClick={() => void handleCheckout(own.is_open).catch(() => undefined)}
      >
        {!open.isPending && <ShoppingCart />}
        {isSoldOut ? "Sold out" : "Go to checkout"}
      </Button>
      {!own.is_open && !isSoldOut && (
        <p className="text-sm text-muted-foreground">
          This switches you to {store.name}, on all your devices.
        </p>
      )}
      <FormStatus error={open.error?.message} />
    </div>
  );
}
