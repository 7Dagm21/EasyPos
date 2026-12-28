import { cn } from "cn";
import type { ComponentProps } from "react";

/** The large title of a public page, from the logo's navy to its green. */
export function HeroTitle({ className, ...props }: ComponentProps<"h1">) {
  return (
    <h1
      className={cn(
        // The padding keeps the tails of letters such as "y" inside the painted area.
        "mx-auto max-w-4xl bg-[linear-gradient(100deg,var(--primary)_15%,var(--chart-1)_55%,#0f7f3b_95%)] bg-clip-text pb-[0.14em] text-[2.5rem] leading-[1.06] font-semibold tracking-[-0.035em] text-balance text-transparent sm:text-6xl",
        className,
      )}
      {...props}
    />
  );
}
