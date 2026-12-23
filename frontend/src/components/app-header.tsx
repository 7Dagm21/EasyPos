import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { Boxes, LayoutDashboard, LogOut, Package, ReceiptText, ShoppingCart } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { healthQueryOptions } from "@/lib/health";

const NAV_ITEMS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/checkout", label: "Checkout", icon: ShoppingCart },
  { to: "/products", label: "Products", icon: Package },
  { to: "/inventory", label: "Inventory", icon: Boxes },
  { to: "/reconciliation", label: "Reconciliation", icon: ReceiptText },
] as const;

export function AppHeader() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const { data: health, isError: healthError } = useQuery(healthQueryOptions());

  function handleLogout() {
    logout();
    void navigate({ to: "/login", search: { redirect: "/" } });
  }

  return (
    <header className="sticky top-0 z-40 border-b bg-card/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3">
        <div className="flex items-center gap-6">
          <Link to="/" className="flex items-center gap-2 text-lg font-semibold tracking-tight">
            <span>EasyPOS</span>
            {healthError ? (
              <Badge variant="destructive" className="text-[11px]">
                API Offline
              </Badge>
            ) : health ? (
              <Badge variant="secondary" className="text-[11px]">
                API {health.status.toUpperCase()}
              </Badge>
            ) : null}
          </Link>

          {isAuthenticated && (
            <nav className="flex flex-wrap items-center gap-1.5 text-sm">
              {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
                <Link
                  key={to}
                  to={to}
                  className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground [&.active]:bg-muted [&.active]:font-semibold [&.active]:text-foreground"
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </Link>
              ))}
            </nav>
          )}
        </div>

        <div className="flex items-center gap-3">
          {isAuthenticated && user ? (
            <>
              <div className="flex items-center gap-2 text-sm">
                <span className="font-medium">{user.full_name}</span>
                <Badge variant="outline" className="capitalize">
                  {user.role}
                </Badge>
              </div>
              <Button variant="outline" size="sm" onClick={handleLogout}>
                <LogOut className="mr-1.5 h-4 w-4" />
                Sign out
              </Button>
            </>
          ) : (
            <Button asChild size="sm" variant="outline">
              <Link to="/login" search={{ redirect: "/" }}>
                Sign in
              </Link>
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
