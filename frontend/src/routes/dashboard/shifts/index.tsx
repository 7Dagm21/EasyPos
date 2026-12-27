import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useAuth } from "@/auth/AuthContext";
import { canManageStore } from "@/auth/roles";
import { ErrorState } from "@/components/error-state";
import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { CurrentShiftCard } from "./-components/current-shift-card";
import { OpenShiftCard } from "./-components/open-shift-card";
import { ShiftHistory } from "./-components/shift-history";
import { ShiftResult } from "./-components/shift-result";
import { currentShiftQueryOptions } from "./-queries";
import type { ClosedShift } from "./-type";

export const Route = createFileRoute("/dashboard/shifts/")({
  component: ShiftsPage,
});

function ShiftsPage() {
  const { user } = useAuth();
  const { data: shift, error, refetch } = useQuery(currentShiftQueryOptions());
  const [closed, setClosed] = useState<ClosedShift>();

  return (
    <div className="space-y-6">
      <PageHeader title="Shifts" description="Check that your cash matches your sales at the end of your work." />
      {closed && <ShiftResult shift={closed} />}
      {shift ? (
        <CurrentShiftCard shift={shift} onClosed={setClosed} />
      ) : shift === null ? (
        <OpenShiftCard onOpened={() => setClosed(undefined)} />
      ) : error ? (
        <ErrorState
          title="Couldn't load your shift"
          message={error.message}
          onRetry={() => void refetch()}
        />
      ) : (
        <Skeleton className="h-48 rounded-2xl" />
      )}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">
          {canManageStore(user) ? "Everyone's shifts" : "Your shifts"}
        </h2>
        <ShiftHistory />
      </section>
    </div>
  );
}
