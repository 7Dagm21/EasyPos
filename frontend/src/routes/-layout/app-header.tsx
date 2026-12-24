import { Link } from "@tanstack/react-router";
import { Brand } from "@/components/brand";
import { Container } from "@/components/container";
import { UserMenu } from "./user-menu";

export function AppHeader() {
  return (
    <header className="sticky top-0 z-20 border-b bg-card">
      <Container className="flex h-16 items-center justify-between">
        <Link
          to="/"
          aria-label="EasyPOS home"
          className="rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Brand />
        </Link>
        <UserMenu />
      </Container>
    </header>
  );
}
