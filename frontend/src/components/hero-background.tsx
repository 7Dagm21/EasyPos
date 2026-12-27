import { cn } from "cn";

/**
 * The logo's blue and green as a soft light over a fine grid, fading into the page.
 * It fills its parent, which needs `relative isolate`.
 */
export function HeroBackground({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "absolute inset-0 -z-10 overflow-hidden mask-[linear-gradient(#000_60%,transparent)] print:hidden",
        className,
      )}
    >
      <div className="absolute inset-0 bg-[radial-gradient(45rem_32rem_at_12%_-5%,rgb(47_98_181/0.26),transparent),radial-gradient(42rem_30rem_at_90%_4%,rgb(31_191_88/0.2),transparent),radial-gradient(60rem_34rem_at_50%_62%,rgb(47_98_181/0.16),transparent)] max-sm:opacity-50" />
      <div className="absolute inset-0 bg-[linear-gradient(to_right,rgb(11_46_107/0.07)_1px,transparent_1px),linear-gradient(to_bottom,rgb(11_46_107/0.07)_1px,transparent_1px)] mask-[radial-gradient(60rem_40rem_at_50%_0%,#000,transparent)] bg-size-[3.5rem_3.5rem]" />
    </div>
  );
}
