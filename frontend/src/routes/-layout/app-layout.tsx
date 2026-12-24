import { useQuery } from "@tanstack/react-query";
import { useLocation } from "@tanstack/react-router";
import { WifiOff } from "lucide-react";
import type { ReactNode } from "react";
import { useAuth } from "@/auth/AuthContext";
import { Brand } from "@/components/brand";
import { Container } from "@/components/container";
import { healthQueryOptions } from "@/lib/health";
import { storeQueryOptions, useSessionSync } from "@/routes/settings/-queries";
import { AppHeader } from "./app-header";
import { DashboardSidebar, SettingsSidebar } from "./app-sidebar";
import { CreateStore } from "./create-store";

function OfflineBanner() {
  const { isError } = useQuery({
    ...healthQueryOptions(),
    // Check often while disconnected so the banner clears soon after the server returns.
    refetchInterval: (query) => (query.state.status === "error" ? 10_000 : 60_000),
  });
  if (!isError) {
    return null;
  }
  return (
    <p
      role="alert"
      className="flex items-center justify-center gap-2 bg-destructive/10 px-4 py-2 text-sm font-medium text-destructive"
    >
      <WifiOff className="size-4" aria-hidden="true" />
      Can&apos;t reach the server. Changes won&apos;t be saved until the connection is back.
    </p>
  );
}

function AppFooter() {
  const { user } = useAuth();
  const { data: store } = useQuery({ ...storeQueryOptions(), enabled: Boolean(user?.role) });
  return (
    <footer className="border-t bg-card text-sm text-muted-foreground">
      <Container className="flex flex-wrap justify-between gap-x-6 gap-y-1 py-4">
        <span>{store?.name}</span>
        <span>EasyPOS {new Date().getFullYear()}</span>
      </Container>
    </footer>
  );
}

/** Header, page, and footer for every signed-in page. The dashboard and settings add a sidebar. */
export function AppLayout({ children }: { children: ReactNode }) {
  const area = useLocation({ select: ({ pathname }) => pathname.split("/")[1] });
  const isSettings = area === "settings";
  const { user } = useAuth();
  useSessionSync();

  // Every other page needs a store, so don't open it for someone removed from theirs.
  const needsStore = !user?.role && !isSettings;
  return (
    <div className="flex min-h-svh flex-col">
      <AppHeader />
      <OfflineBanner />
      <Container
        size={isSettings ? "narrow" : "default"}
        className="flex flex-1 flex-col gap-6 py-6 md:flex-row lg:gap-8 lg:py-8"
      >
        {isSettings && <SettingsSidebar />}
        {area === "dashboard" && !needsStore && <DashboardSidebar />}
        <main className="min-w-0 flex-1">{needsStore ? <CreateStore /> : children}</main>
      </Container>
      <AppFooter />
    </div>
  );
}

/** Centered layout for sign-in, registration, and password pages. */
export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-svh py-10">
      <Container>
        <div className="flex justify-center">
          <Brand />
        </div>
        {children}
      </Container>
    </main>
  );
}
