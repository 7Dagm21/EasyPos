import type { ComponentProps } from "react";
import { useSeen } from "@/lib/use-seen";
import { cn } from "@/lib/utils";

const DIRECTIONS = {
  up: "motion-safe:animate-reveal-up",
  left: "motion-safe:animate-reveal-left",
  right: "motion-safe:animate-reveal-right",
} as const;

interface RevealProps extends ComponentProps<"div"> {
  /** Where it comes from. Clip the parent for `left` and `right`. */
  from?: keyof typeof DIRECTIONS;
  /** Milliseconds, to bring in neighbors one after another. */
  delay?: number;
}

/** Fades and slides its content in, once, when it is scrolled into view. Reduced motion shows it at once. */
export function Reveal({ from = "up", delay = 0, className, style, ...props }: RevealProps) {
  const [ref, isSeen] = useSeen<HTMLDivElement>();
  return (
    <div
      ref={ref}
      className={cn(isSeen ? DIRECTIONS[from] : "motion-safe:opacity-0 print:opacity-100", className)}
      style={{ ...style, animationDelay: `${delay}ms` }}
      {...props}
    />
  );
}
