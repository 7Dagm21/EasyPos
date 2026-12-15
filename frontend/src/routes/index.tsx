import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { fetchHealth, fetchProducts, type HealthResponse, type Product } from "../api/client";

export const Route = createFileRoute("/")({
  component: DashboardPage,
});

function DashboardPage() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([fetchHealth(), fetchProducts()])
      .then(([healthData, productList]) => {
        setHealth(healthData);
        setProducts(productList);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "Failed to reach backend API");
      });
  }, []);

  return (
    <main>
      <h1>EasyPOS Dashboard</h1>
      <p>
        Backend Status:{" "}
        {error ? (
          <strong style={{ color: "crimson" }}>Error: {error}</strong>
        ) : health ? (
          <strong style={{ color: "green" }}>
            {health.status} ({health.service})
          </strong>
        ) : (
          "Checking..."
        )}
      </p>

      <h2>Inventory Catalog</h2>
      <ul>
        {products.map((product) => (
          <li key={product.sku}>
            {product.sku} — {product.name} ({product.unit_price} ETB, Stock: {product.stock})
          </li>
        ))}
      </ul>
    </main>
  );
}
