import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { cn } from "cn";
import { Download, ReceiptText } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import { canManageStore } from "@/auth/roles";
import { EmptyState } from "@/components/empty-state";
import { ErrorState } from "@/components/error-state";
import { FormStatus } from "@/components/form-status";
import { PageHeader } from "@/components/page-header";
import { Pagination } from "@/components/pagination";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { RECEIPTS_PAGE_SIZE } from "./-api";
import { ReceiptFilters } from "./-components/receipt-filters";
import { ReceiptsTable } from "./-components/receipts-table";
import { receiptsQueryOptions, useExportReceipts } from "./-queries";
import { receiptSearchSchema } from "./-schema";

export const Route = createFileRoute("/dashboard/receipts/")({
  validateSearch: receiptSearchSchema,
  component: ReceiptsPage,
});

function ReceiptsPage() {
  const { user } = useAuth();
  const navigate = Route.useNavigate();
  const filters = Route.useSearch();
  const { data, error, refetch, isPlaceholderData } = useQuery(receiptsQueryOptions(filters));
  const exportCsv = useExportReceipts();
  const isFiltered = Boolean(filters.search || filters.from || filters.to);

  return (
    <div className="space-y-6">
      <PageHeader title="Receipts" description="Find a past sale, open it, and print it.">
        {canManageStore(user) && (
          <Button
            title="Download every receipt that matches the search and dates"
            disabled={!data?.count}
            isBusy={exportCsv.isPending}
            onClick={() => exportCsv.mutate(filters)}
          >
            {!exportCsv.isPending && <Download />}
            {exportCsv.isPending ? "Exporting..." : "Export CSV"}
          </Button>
        )}
      </PageHeader>
      <FormStatus error={exportCsv.error?.message} />
      <ReceiptFilters
        filters={filters}
        onChange={(patch) =>
          // Other results start again from page 1.
          void navigate({
            search: (current) => ({ ...current, ...patch, page: undefined }),
            replace: true,
          })
        }
      />

      {error ? (
        <ErrorState
          title="Couldn't load receipts"
          message={error.message}
          onRetry={() => void refetch()}
        />
      ) : !data ? (
        <Skeleton className="h-80 rounded-2xl" />
      ) : data.count === 0 ? (
        <EmptyState
          icon={ReceiptText}
          title={isFiltered ? "No receipts found" : "No sales yet"}
          description={
            isFiltered
              ? "Try another search or other dates."
              : "Every completed sale gets a receipt here."
          }
        />
      ) : (
        <div
          aria-busy={isPlaceholderData}
          className={cn("space-y-4 transition-opacity", isPlaceholderData && "opacity-60")}
        >
          <ReceiptsTable receipts={data.results} />
          <Pagination
            label="Receipt pages"
            page={filters.page ?? 1}
            pageSize={RECEIPTS_PAGE_SIZE}
            total={data.count}
            onChange={(page) =>
              void navigate({ search: (current) => ({ ...current, page }), replace: true })
            }
          />
        </div>
      )}
    </div>
  );
}
