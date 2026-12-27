import { useQuery } from "@tanstack/react-query";
import { useLocation } from "@tanstack/react-router";
import { WifiOff } from "lucide-react";
import type { ReactNode } from "react";
import { useAuth } from "@/auth/AuthContext";
import { Container } from "@/components/container";
import { HeroBackground } from "@/components/hero-background";
import { healthQueryOptions } from "@/lib/health";
import { useSessionSync } from "@/routes/settings/-queries";
import { AppHeader } from "./app-header";
import { DashboardSidebar, SettingsSidebar } from "./app-sidebar";
import { CreateStore } from "./create-store";
import { isPublicPage } from "./navigation";
import { SiteFooter } from "./site-footer";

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
      className="flex items-center justify-center gap-2 bg-destructive/10 px-4 py-2 text-sm font-medium text-destructive print:hidden"
    >
      <WifiOff className="size-4" aria-hidden="true" />
      Can&apos;t reach the server. Changes won&apos;t be saved until the connection is back.
    </p>
  );
}

/** Header, page, and footer for every signed-in page. The dashboard and settings add a sidebar. */
export function AppLayout({ children }: { children: ReactNode }) {
  const pathname = useLocation({ select: (location) => location.pathname });
  const area = pathname.split("/")[1];
  const isSettings = area === "settings";
  const { user } = useAuth();
  useSessionSync();

  // Every other page needs a store, so don't open it for someone removed from theirs.
  const needsStore = !user?.role && !isSettings && !isPublicPage(pathname);
  return (
    <div className="relative isolate flex min-h-svh flex-col">
      <HeroBackground className="h-80 opacity-60" />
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
      <SiteFooter />
    </div>
  );
}

/** For the sign-in pages, and the product pages while signed out. */
export function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative isolate flex min-h-svh flex-col">
      <HeroBackground className="h-160" />
      <AppHeader />
      <OfflineBanner />
      <Container className="flex-1 py-6 lg:py-8">
        <main>{children}</main>
      </Container>
      <SiteFooter />
    </div>
  );
}

/** For the homepage, about, and products pages, signed in or not. */
export function FullWidthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col">
      <AppHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}
