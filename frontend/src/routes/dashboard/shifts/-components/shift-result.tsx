import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatMoney } from "@/lib/utils";
import type { ClosedShift } from "../-type";
import { VarianceBadge } from "./variance-badge";

/** The comparison shown right after a shift is closed. */
export function ShiftResult({ shift }: { shift: ClosedShift }) {
  const facts = [
    ["Cash you started with", shift.opening_float],
    ["Cash sales", shift.expected_cash - shift.opening_float],
    ["Cash you should have", shift.expected_cash],
    ["Cash you counted", shift.counted_cash],
  ] as const;

  return (
    <Card role="status">
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2">
          Shift closed
          <VarianceBadge variance={shift.variance} />
        </CardTitle>
      </CardHeader>
      <CardContent>
        <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {facts.map(([label, amount]) => (
            <div key={label}>
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="mt-1 font-medium tabular-nums">{formatMoney(amount)}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}
