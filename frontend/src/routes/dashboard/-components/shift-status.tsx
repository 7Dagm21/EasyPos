import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Banknote } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatDateTime } from "@/lib/utils";
import { currentShiftQueryOptions } from "@/routes/dashboard/shifts/-queries";

/** Whether the signed-in user has an open shift. */
export function ShiftStatus() {
  const { data: shift } = useQuery(currentShiftQueryOptions());
  if (shift === undefined) {
    return null;
  }
  return (
    <Card>
      <CardContent className="flex flex-wrap items-center gap-3">
        <Banknote className="size-5 text-primary" aria-hidden="true" />
        <p className="min-w-0 flex-1">
          {shift
            ? `Your shift is open since ${formatDateTime(shift.opened_at, "medium")}.`
            : "You have no open shift."}
        </p>
        <Button variant="outline" size="sm" asChild>
          <Link to="/dashboard/shifts">{shift ? "View shift" : "Open a shift"}</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
