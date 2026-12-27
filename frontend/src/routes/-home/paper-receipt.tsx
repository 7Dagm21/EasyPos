import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const ITEMS = [
  { name: "Roasted coffee 500 g", amount: "1 × 420.00", subtotal: "420.00" },
  { name: "Brown bread", amount: "2 × 75.00", subtotal: "150.00" },
  { name: "White honey 1 kg", amount: "1 × 650.00", subtotal: "650.00" },
] as const;

/** The receipt of the sale in the hero's screenshot, with a torn edge. It prints once, when it is scrolled into view. */
export function PaperReceipt({ className }: { className: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [isSeen, setIsSeen] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setIsSeen(true);
          observer.disconnect();
        }
      },
      { threshold: 0.4 },
    );
    if (ref.current) {
      observer.observe(ref.current);
    }
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} aria-hidden="true" className={className}>
      {/* The slot the paper comes out of. */}
      <div className="relative z-10 h-2.5 rounded-full bg-[#04163a] shadow-[inset_0_2px_3px_rgb(0_0_0/0.6)]" />
      <div className="mx-3 -mt-1.5 pb-6 [clip-path:inset(0_-2rem_-2rem)]">
        <div
          className={cn(
            "drop-shadow-[0_14px_18px_rgb(4_22_58/0.28)]",
            isSeen
              ? "motion-safe:animate-[print-receipt_2.2s_steps(14)_backwards]"
              : "motion-safe:-translate-y-full",
          )}
        >
          <div className="torn-edge bg-white px-5 pt-7 pb-9 text-[0.8125rem] leading-5 text-foreground tabular-nums">
            <p className="text-center text-base font-semibold">Selam Mini Market</p>
            <p className="text-center text-muted-foreground">Bole Road, Addis Ababa</p>
            <ul className="mt-4 space-y-2 border-y border-dashed border-foreground/25 py-3">
              {ITEMS.map(({ name, amount, subtotal }) => (
                <li key={name} className="flex justify-between gap-3">
                  <span>
                    {name}
                    <span className="block text-muted-foreground">{amount}</span>
                  </span>
                  {subtotal}
                </li>
              ))}
            </ul>
            <p className="mt-3 flex items-baseline justify-between">
              Paid in cash
              <span className="text-lg font-semibold">1,220.00 ETB</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
