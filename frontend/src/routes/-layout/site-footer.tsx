import { useQuery } from "@tanstack/react-query";
import { Link, type LinkProps } from "@tanstack/react-router";
import { ArrowUp } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import { Brand } from "@/components/brand";
import { Container } from "@/components/container";
import { cn } from "@/lib/utils";
import { profileQueryOptions } from "@/routes/settings/-queries";
import { NewsletterForm } from "./newsletter-form";

interface FooterLink {
  to: LinkProps["to"];
  hash?: string;
  label: string;
}

const EXPLORE: readonly FooterLink[] = [
  { to: "/", label: "Home" },
  { to: "/products", label: "Products" },
  { to: "/about", label: "About" },
];

/** Sections of the homepage. */
const FEATURES: readonly FooterLink[] = [
  { to: "/", hash: "stock", label: "Low stock" },
  { to: "/", hash: "receipts", label: "Past receipts" },
  { to: "/", hash: "closing", label: "Cash at closing" },
  { to: "/", hash: "reports", label: "Sales reports" },
];

const VISITOR: readonly FooterLink[] = [...EXPLORE, { to: "/login", label: "Get Started" }];

const MEMBER: readonly FooterLink[] = [
  { to: "/dashboard", label: "Dashboard" },
  { to: "/dashboard/checkout", label: "Point of sale" },
  { to: "/settings/profile", label: "Profile" },
  { to: "/help", label: "Help" },
];

interface SocialLink {
  label: string;
  href: string;
  /** An SVG path, drawn in a 24 by 24 box. */
  icon: string;
}

/** Add an account here once it exists. */
const SOCIAL_LINKS: readonly SocialLink[] = [
  {
    label: "GitHub",
    href: "https://github.com/7Dagm21/EasyPos",
    icon: "M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12",
  },
];

const FOCUS_CLASS = "outline-none focus-visible:ring-2 focus-visible:ring-white";

/** The footer of every page. */
export function SiteFooter() {
  const { isAuthenticated } = useAuth();
  return (
    <footer className="bg-primary text-sm text-white print:hidden">
      <Container>
        <div
          className={cn(
            "grid grid-cols-2 gap-x-6 gap-y-12 pt-16 pb-14 lg:gap-x-8 lg:pt-20",
            isAuthenticated
              ? "lg:grid-cols-[minmax(0,1.6fr)_repeat(3,minmax(0,1fr))_minmax(0,2.2fr)]"
              : "lg:grid-cols-[minmax(0,1.8fr)_repeat(2,minmax(0,1fr))_minmax(0,1.8fr)]",
          )}
        >
          <div className="max-lg:col-span-2">
            <Brand isLight />
            <p className="mt-5 max-w-xs text-base leading-relaxed text-white/75">
              Sales, stock, receipts, and the cash at closing, for small shops.
            </p>
          </div>
          <LinkGroup title="Explore" links={isAuthenticated ? EXPLORE : VISITOR} />
          <LinkGroup title="What it does" links={FEATURES} />
          {isAuthenticated && <StoreLinks />}
          <div className="max-lg:col-span-2 max-lg:max-w-md">
            <NewsletterForm />
          </div>
        </div>
        <div className="flex items-center justify-between gap-6 border-t border-white/15 py-5 text-white/75">
          <p>© {new Date().getFullYear()} EasyPOS</p>
          <ul className="flex gap-3">
            {SOCIAL_LINKS.map((link) => (
              <li key={link.label}>
                <SocialButton {...link} />
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0 })}
            className={`flex items-center gap-2 rounded-sm hover:text-white ${FOCUS_CLASS}`}
          >
            Back to top
            <ArrowUp className="size-4" aria-hidden="true" />
          </button>
        </div>
      </Container>
    </footer>
  );
}

function SocialButton({ label, href, icon }: SocialLink) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      aria-label={`EasyPOS on ${label}`}
      className={`flex size-11 items-center justify-center rounded-full border border-white/25 transition-colors hover:border-brand hover:bg-brand hover:text-brand-foreground ${FOCUS_CLASS}`}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5 fill-current">
        <path d={icon} />
      </svg>
    </a>
  );
}

/** Titled with the store being worked in, for people who have several. */
function StoreLinks() {
  const { data: profile } = useQuery(profileQueryOptions());
  return <LinkGroup title={profile?.workspace?.name ?? "Your shop"} links={MEMBER} />;
}

function LinkGroup({ title, links }: { title: string; links: readonly FooterLink[] }) {
  return (
    <nav aria-label={title}>
      <h2 className="font-semibold break-words">{title}</h2>
      <ul className="mt-4 space-y-1">
        {links.map(({ to, hash, label }) => (
          <li key={label}>
            <Link
              to={to}
              hash={hash}
              className={`inline-block rounded-sm py-1.5 text-white/75 underline-offset-4 hover:text-white hover:underline ${FOCUS_CLASS}`}
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
