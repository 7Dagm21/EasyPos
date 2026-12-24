import { useQuery } from "@tanstack/react-query";
import { WifiOff } from "lucide-react";
import type { ReactNode } from "react";
import { Brand } from "@/components/brand";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { fetchMyWorkspace } from "@/lib/api-client";
import { healthQueryOptions } from "@/lib/health";
import { AppSidebar } from "./app-sidebar";
import { UserMenu } from "./user-menu";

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

function StoreName() {
  const { data: store } = useQuery({
    queryKey: ["auth", "workspace"],
    queryFn: fetchMyWorkspace,
    retry: false,
  });
  return <span className="truncate text-sm font-medium">{store?.name}</span>;
}

/** Sidebar and top bar around every signed-in page. */
export function AppLayout({ children }: { children: ReactNode }) {
  return (
    <TooltipProvider>
      <SidebarProvider defaultOpen={!document.cookie.includes("sidebar_state=false")}>
        <AppSidebar />
        <SidebarInset className="min-w-0">
          <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-3 border-b bg-card px-4">
            <SidebarTrigger />
            <StoreName />
            <div className="ml-auto">
              <UserMenu />
            </div>
          </header>
          <OfflineBanner />
          <div className="mx-auto w-full max-w-7xl px-4 py-6 lg:px-8">{children}</div>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  );
}

/** Centered layout for sign-in, registration, and password pages. */
export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto min-h-svh max-w-6xl px-4 py-10">
      <div className="flex justify-center">
        <Brand />
      </div>
      {children}
    </main>
  );
}
