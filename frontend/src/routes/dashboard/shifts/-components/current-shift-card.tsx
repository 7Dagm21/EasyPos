import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatDateTime, formatMoney } from "@/lib/utils";
import type { ClosedShift, OpenShift } from "../-type";
import { CloseShiftDialog } from "./close-shift-dialog";

interface CurrentShiftCardProps {
  shift: OpenShift;
  onClosed: (shift: ClosedShift) => void;
}

/** The user's open shift. */
export function CurrentShiftCard({ shift, onClosed }: CurrentShiftCardProps) {
  const [isClosing, setIsClosing] = useState(false);
  const facts = [
    ["Opened", formatDateTime(shift.opened_at, "medium")],
    ["Cash you started with", formatMoney(shift.opening_float)],
    ["Sales so far", shift.sales_count],
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Your shift is open</CardTitle>
        <CardDescription>When you finish selling, count all your cash and close the shift.</CardDescription>
        <CardAction>
          <Button onClick={() => setIsClosing(true)}>Close shift</Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        <dl className="grid gap-4 sm:grid-cols-3">
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="mt-1 font-medium tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
      {isClosing && <CloseShiftDialog onClose={() => setIsClosing(false)} onClosed={onClosed} />}
    </Card>
  );
}
