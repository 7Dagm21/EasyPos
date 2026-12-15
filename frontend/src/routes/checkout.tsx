import { useMutation } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { submitCheckout } from "@/api/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/checkout")({
  component: CheckoutPage,
});

function CheckoutPage() {
  const [sku, setSku] = useState("SKU-101");
  const [quantity, setQuantity] = useState(1);

  const checkoutMutation = useMutation({
    mutationFn: () => submitCheckout([{ sku, quantity }]),
  });

  function handleCheckout(event: React.FormEvent) {
    event.preventDefault();
    checkoutMutation.mutate();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>POS Checkout</CardTitle>
        <CardDescription>Submit cart items to the backend checkout endpoint.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={handleCheckout} className="flex flex-wrap items-center gap-3">
          <Input
            className="w-44"
            value={sku}
            onChange={(e) => setSku(e.target.value)}
            placeholder="SKU"
          />
          <Input
            className="w-24"
            type="number"
            min={1}
            value={quantity}
            onChange={(e) => setQuantity(Number(e.target.value))}
          />
          <Button type="submit" disabled={checkoutMutation.isPending}>
            {checkoutMutation.isPending ? "Processing..." : "Process Sale"}
          </Button>
        </form>
        {checkoutMutation.error && (
          <p className="text-sm text-destructive">{checkoutMutation.error.message}</p>
        )}
        {checkoutMutation.data && (
          <p className="text-sm text-muted-foreground">
            Receipt {checkoutMutation.data.receipt_number}: {checkoutMutation.data.total}{" "}
            {checkoutMutation.data.currency}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
