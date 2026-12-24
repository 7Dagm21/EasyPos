import { Store } from "lucide-react";

export function Brand() {
  return (
    <span className="flex items-center gap-2.5 text-lg font-semibold tracking-tight">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <Store className="size-4.5" aria-hidden="true" />
      </span>
      <span>
        Easy<span className="text-primary">POS</span>
      </span>
    </span>
  );
}
