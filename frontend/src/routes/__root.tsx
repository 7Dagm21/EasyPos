import { createRootRoute, Link, Outlet } from "@tanstack/react-router";
import { TanStackRouterDevtools } from "@tanstack/react-router-devtools";

export const Route = createRootRoute({
  component: () => (
    <div style={{ fontFamily: "system-ui, sans-serif", maxWidth: 800, margin: "2rem auto", padding: "0 1rem" }}>
      <header style={{ display: "flex", gap: "1rem", alignItems: "center", borderBottom: "1px solid #ddd", paddingBottom: "0.75rem", marginBottom: "1.5rem" }}>
        <strong>EasyPOS</strong>
        <nav style={{ display: "flex", gap: "1rem" }}>
          <Link to="/" className="[&.active]:font-bold">
            Dashboard
          </Link>
          <Link to="/checkout" className="[&.active]:font-bold">
            Checkout
          </Link>
        </nav>
      </header>
      <Outlet />
      <TanStackRouterDevtools />
    </div>
  ),
});
