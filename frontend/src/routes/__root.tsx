import { useQuery, type QueryClient } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { createRootRouteWithContext, Link, Outlet, useNavigate } from "@tanstack/react-router";
import { TanStackRouterDevtools } from "@tanstack/react-router-devtools";
import { Building2, LogOut, Package, ReceiptText, ShoppingCart, LayoutDashboard, UserCircle } from "lucide-react";
import { fetchMyWorkspace, healthQueryOptions } from "@/api/client";
import { useAuth, type AuthContextValue } from "@/auth/AuthContext";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export interface RouterContext {
  queryClient: QueryClient;
  auth: AuthContextValue;
}

export const Route = createRootRouteWithContext<RouterContext>()({
  component: RootLayout,
});

function RootLayout() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const { data: health, isError: healthError } = useQuery(healthQueryOptions());
  const { data: workspace } = useQuery({
    queryKey: ["auth", "workspace"],
    queryFn: fetchMyWorkspace,
    enabled: isAuthenticated,
    retry: false,
  });

  async function handleLogout() {
    await logout();
    void navigate({ to: "/login", search: { redirect: "/" }, replace: true });
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b bg-card">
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
              <nav className="flex flex-wrap items-center gap-4 text-sm">
                <Link
                  to="/"
                  className="flex items-center gap-1.5 text-muted-foreground transition-colors hover:text-foreground [&.active]:font-semibold [&.active]:text-foreground"
                >
                  <LayoutDashboard className="h-4 w-4" />
                  Dashboard
                </Link>
                <Link
                  to="/checkout"
                  className="flex items-center gap-1.5 text-muted-foreground transition-colors hover:text-foreground [&.active]:font-semibold [&.active]:text-foreground"
                >
                  <ShoppingCart className="h-4 w-4" />
                  Checkout
                </Link>
                <Link
                  to="/inventory"
                  className="flex items-center gap-1.5 text-muted-foreground transition-colors hover:text-foreground [&.active]:font-semibold [&.active]:text-foreground"
                >
                  <Package className="h-4 w-4" />
                  Inventory
                </Link>
                {(user?.role === "owner" || user?.role === "manager") && (
                  <Link
                    to="/reconciliation"
                    className="flex items-center gap-1.5 text-muted-foreground transition-colors hover:text-foreground [&.active]:font-semibold [&.active]:text-foreground"
                  >
                    <ReceiptText className="h-4 w-4" />
                    Reconciliation
                  </Link>
                )}
                <Link
                  to="/workspace"
                  className="flex items-center gap-1.5 text-muted-foreground transition-colors hover:text-foreground [&.active]:font-semibold [&.active]:text-foreground"
                >
                  <Building2 className="h-4 w-4" />
                  Workspace
                </Link>
                <Link
                  to="/profile"
                  className="flex items-center gap-1.5 text-muted-foreground transition-colors hover:text-foreground [&.active]:font-semibold [&.active]:text-foreground"
                >
                  <UserCircle className="h-4 w-4" />
                  Profile
                </Link>
              </nav>
            )}
          </div>

          <div className="flex items-center gap-3">
            {isAuthenticated && user ? (
              <>
                <div className="flex items-center gap-2 text-sm">
                  {workspace && (
                    <Badge variant="secondary" className="hidden sm:inline-flex">
                      {workspace.name}
                    </Badge>
                  )}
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

      <main className="mx-auto max-w-6xl px-4 py-6">
        <Outlet />
      </main>

      <TanStackRouterDevtools position="bottom-left" />
      <ReactQueryDevtools buttonPosition="bottom-right" />
    </div>
  );
}
