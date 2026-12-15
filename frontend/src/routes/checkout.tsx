import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { apiClient } from "../api/client";

export const Route = createFileRoute("/checkout")({
  component: CheckoutPage,
});

function CheckoutPage() {
  const [sku, setSku] = useState("SKU-101");
  const [quantity, setQuantity] = useState(1);
  const [result, setResult] = useState<string | null>(null);

  async function handleCheckout(event: React.FormEvent) {
    event.preventDefault();
    try {
      const { data } = await apiClient.post("/sales/checkout/", {
        items: [{ sku, quantity }],
      });
      setResult(`Total: ${data.total} ${data.currency}`);
    } catch (err: unknown) {
      setResult(err instanceof Error ? err.message : "Checkout failed");
    }
  }

  return (
    <main>
      <h1>POS Checkout</h1>
      <form onSubmit={handleCheckout} style={{ display: "flex", gap: "0.75rem", alignItems: "center" }}>
        <input value={sku} onChange={(e) => setSku(e.target.value)} placeholder="SKU" />
        <input
          type="number"
          min={1}
          value={quantity}
          onChange={(e) => setQuantity(Number(e.target.value))}
        />
        <button type="submit">Process Sale</button>
      </form>
      {result && <p>{result}</p>}
    </main>
  );
}
