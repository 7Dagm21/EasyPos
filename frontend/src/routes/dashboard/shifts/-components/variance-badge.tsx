import { Badge } from "@/components/ui/badge";
import { cn, formatMoney } from "@/lib/utils";

/** How the counted cash compares with the expected cash. */
export function VarianceBadge({ variance }: { variance: number }) {
  const [label, tone] =
    variance === 0
      ? ["Exact", "border-success/25 bg-success/10 text-success"]
      : variance < 0
        ? [`${formatMoney(-variance)} short`, "border-destructive/30 bg-destructive/10 text-destructive"]
        : [`${formatMoney(variance)} over`, "border-warning/25 bg-warning/10 text-warning"];
  return (
    <Badge variant="outline" className={cn("font-medium tabular-nums", tone)}>
      {label}
    </Badge>
  );
}
