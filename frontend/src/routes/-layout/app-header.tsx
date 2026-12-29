import { Link } from "@tanstack/react-router";
import { LayoutDashboard } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import { Brand } from "@/components/brand";
import { Container } from "@/components/container";
import { Button } from "@/components/ui/button";
import { NotificationBell } from "./notification-bell";
import { ProductSearchLink } from "./product-search-link";
import { UserMenu } from "./user-menu";

const LINK_CLASS =
  "flex h-9 items-center gap-2 rounded-lg px-2 sm:px-3 text-sm font-medium outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring";
const TAB_CLASS = `${LINK_CLASS} aria-[current=page]:bg-accent aria-[current=page]:text-accent-foreground`;

/** Phones have no room for these. There, the search icon opens the products, and the footer has both. */
function PublicLinks() {
  return (
    <>
      <Link to="/products" className={`${TAB_CLASS} max-sm:hidden`}>
        Products
      </Link>
      <Link to="/about" className={`${TAB_CLASS} max-sm:hidden`}>
        About
      </Link>
    </>
  );
}

export function AppHeader() {
  const { isAuthenticated } = useAuth();
  return (
    <header className="sticky top-0 z-20 border-b bg-card print:hidden">
      <Container className="flex h-16 items-center justify-between">
        <Link
          to="/"
          aria-label="EasyPOS home"
          className="shrink-0 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Brand />
        </Link>
        {isAuthenticated ? (
          <div className="flex items-center gap-2 sm:gap-4">
            <nav aria-label="Main" className="flex items-center sm:gap-1">
              <PublicLinks />
              <ProductSearchLink className={LINK_CLASS} />
              <Link
                to="/dashboard"
                className={TAB_CLASS}
              >
                <LayoutDashboard className="size-4" aria-hidden="true" />
                Dashboard
              </Link>
            </nav>
            <NotificationBell />
            <UserMenu />
          </div>
        ) : (
          <nav aria-label="Main" className="flex items-center gap-1 sm:gap-2">
            <PublicLinks />
            <ProductSearchLink className={LINK_CLASS} />
            <Button asChild>
              <Link to="/login">Get Started</Link>
            </Button>
          </nav>
        )}
      </Container>
    </header>
  );
}
