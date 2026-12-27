import type { LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const TONES = {
  default: "bg-primary text-brand",
  warning: "bg-warning/10 text-warning",
} as const;

interface StatCardProps {
  label: string;
  /** Leave undefined while loading. */
  value?: string | number;
  hint?: string;
  icon: LucideIcon;
  tone?: keyof typeof TONES;
}

export function StatCard({ label, value, hint, icon: Icon, tone = "default" }: StatCardProps) {
  return (
    <Card>
      <CardContent className="space-y-3">
        <div className="flex items-center gap-3">
          <span
            className={cn("flex size-10 items-center justify-center rounded-xl", TONES[tone])}
            aria-hidden="true"
          >
            <Icon className="size-5" />
          </span>
          <p className="text-sm text-muted-foreground">{label}</p>
        </div>
        {value === undefined ? (
          <Skeleton className="h-8 w-28" />
        ) : (
          <p className="text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
        )}
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  );
}
