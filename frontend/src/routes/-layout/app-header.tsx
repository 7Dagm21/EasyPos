import { Link } from "@tanstack/react-router";
import { LayoutDashboard } from "lucide-react";
import { Brand } from "@/components/brand";
import { Container } from "@/components/container";
import { UserMenu } from "./user-menu";

export function AppHeader() {
  return (
    <header className="sticky top-0 z-20 border-b bg-card print:hidden">
      <Container className="flex h-16 items-center justify-between">
        <Link
          to="/"
          aria-label="EasyPOS home"
          className="rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Brand />
        </Link>
        <div className="flex items-center gap-2 sm:gap-4">
          <nav aria-label="Main">
            <Link
              to="/dashboard"
              className="flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-medium outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring aria-[current=page]:bg-accent aria-[current=page]:text-accent-foreground"
            >
              <LayoutDashboard className="size-4" aria-hidden="true" />
              Dashboard
            </Link>
          </nav>
          <UserMenu />
        </div>
      </Container>
    </header>
  );
}
