import type { QueryClient } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { createRootRouteWithContext, Outlet, redirect, useLocation } from "@tanstack/react-router";
import { TanStackRouterDevtools } from "@tanstack/react-router-devtools";
import type { AuthContextValue } from "@/auth/AuthContext";
import { useAuth } from "@/auth/AuthContext";
import { AppLayout, FullWidthLayout, PublicLayout } from "./-layout/app-layout";
import { canOpenPath, isFullWidthPage, isPublicPage } from "./-layout/navigation";

export interface RouterContext {
  queryClient: QueryClient;
  auth: AuthContextValue;
}

/** Routes for signing in. Only these and isPublicPage are reachable while signed out. */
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
    if (PUBLIC_PATHS.has(pathname) || isPublicPage(pathname)) {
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

function layoutFor(pathname: string, isAuthenticated: boolean) {
  if (isFullWidthPage(pathname)) {
    return FullWidthLayout;
  }
  return isAuthenticated && !PUBLIC_PATHS.has(pathname) ? AppLayout : PublicLayout;
}

function RootLayout() {
  const { isAuthenticated } = useAuth();
  const pathname = useLocation({ select: (location) => normalizePath(location.pathname) });
  const Layout = layoutFor(pathname, isAuthenticated);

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
