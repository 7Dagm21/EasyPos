import type { QueryClient } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { createRootRouteWithContext, Outlet, redirect, useLocation } from "@tanstack/react-router";
import { TanStackRouterDevtools } from "@tanstack/react-router-devtools";
import type { AuthContextValue } from "@/auth/AuthContext";
import { useAuth } from "@/auth/AuthContext";
import { AppLayout, AuthLayout } from "./-layout/app-layout";
import { canOpenPath } from "./-layout/navigation";

export interface RouterContext {
  queryClient: QueryClient;
  auth: AuthContextValue;
}

/** Routes reachable while signed out. Every other route requires a session. */
const PUBLIC_PATHS = new Set([
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
]);

function normalizePath(pathname: string): string {
  return pathname.replace(/\/+$/, "") || "/";
}

export const Route = createRootRouteWithContext<RouterContext>()({
  beforeLoad: ({ context, location }) => {
    const pathname = normalizePath(location.pathname);
    if (PUBLIC_PATHS.has(pathname)) {
      return;
    }
    if (!context.auth.isAuthenticated) {
      throw redirect({ to: "/login", search: { redirect: location.href } });
    }
    if (!canOpenPath(pathname, context.auth.user?.role)) {
      throw redirect({ to: "/dashboard" });
    }
  },
  component: RootLayout,
});

function RootLayout() {
  const { isAuthenticated } = useAuth();
  const isPublic = useLocation({
    select: (location) => PUBLIC_PATHS.has(normalizePath(location.pathname)),
  });
  const Layout = isAuthenticated && !isPublic ? AppLayout : AuthLayout;

  return (
    <>
      <Layout>
        <Outlet />
      </Layout>
      {import.meta.env.DEV && (
        <div className="print:hidden">
          <TanStackRouterDevtools position="bottom-right" />
          <ReactQueryDevtools initialIsOpen={false} buttonPosition="bottom-left" />
        </div>
      )}
    </>
  );
}
