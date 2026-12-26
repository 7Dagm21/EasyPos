import { Link, type LinkProps } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";

interface BackLinkProps extends Pick<LinkProps, "to" | "params"> {
  children: ReactNode;
}

/** From a details page to its list. */
export function BackLink({ children, ...link }: BackLinkProps) {
  return (
    <Link
      {...link}
      className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground print:hidden"
    >
      <ArrowLeft className="size-4" aria-hidden="true" />
      {children}
    </Link>
  );
}
