import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Printer } from "lucide-react";
import { BackLink } from "@/components/back-link";
import { ErrorState } from "@/components/error-state";
import { PageHeader } from "@/components/page-header";
import { Receipt } from "@/components/receipt";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api-client";
import { receiptQueryOptions } from "./-queries";

export const Route = createFileRoute("/dashboard/receipts/$receiptNumber")({
  component: ReceiptPage,
});

function ReceiptPage() {
  const { receiptNumber } = Route.useParams();
  const { data: sale, error, refetch } = useQuery(receiptQueryOptions(receiptNumber));

  return (
    <div className="mx-auto max-w-md space-y-6">
      <div className="space-y-6 print:hidden">
        <BackLink to="/dashboard/receipts">Receipts</BackLink>
        <PageHeader title="Receipt">
          {sale && (
            <Button onClick={() => window.print()}>
              <Printer />
              Print receipt
            </Button>
          )}
        </PageHeader>
      </div>
      {sale ? (
        <Receipt sale={sale} />
      ) : error ? (
        <ErrorState
          title="Couldn't open this receipt"
          message={
            error instanceof ApiError && error.status === 404
              ? "Your store has no such receipt."
              : error.message
          }
          onRetry={() => void refetch()}
        />
      ) : (
        <Skeleton className="h-96 rounded-2xl" />
      )}
    </div>
  );
}
