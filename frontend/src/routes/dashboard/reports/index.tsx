import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { cn } from "cn";
import { Banknote, Download, Receipt, ShoppingBag } from "lucide-react";
import { DailySalesChart } from "@/components/daily-sales-chart";
import { ErrorState } from "@/components/error-state";
import { FormStatus } from "@/components/form-status";
import { PageHeader } from "@/components/page-header";
import { PaymentMethodChart } from "@/components/payment-method-chart";
import { StatCard } from "@/components/stat-card";
import { Button } from "@/components/ui/button";
import { addDays, countDays, storeToday } from "@/lib/store-dates";
import { formatDate, formatMoney } from "@/lib/utils";
import { useExportReceipts } from "@/routes/dashboard/receipts/-queries";
import { BestSellers } from "./-components/best-sellers";
import { ReportFilters } from "./-components/report-filters";
import { salesReportQueryOptions } from "./-queries";
import { reportSearchSchema } from "./-schema";
import type { ReportRange } from "./-type";

export const Route = createFileRoute("/dashboard/reports/")({
  validateSearch: reportSearchSchema,
  component: ReportsPage,
});

/** The longest report the server makes. */
const MAX_DAYS = 366;

/** Checked here too, so typing a date doesn't send a request for every wrong one on the way. */
function rangeError({ from, to }: ReportRange): string | undefined {
  const days = countDays(from, to);
  if (days < 1) {
    return "The last day can't be before the first day.";
  }
  return days > MAX_DAYS ? "Choose at most one year." : undefined;
}

function describePeriod(first: string, last: string): string {
  // Without a time, the day is read as UTC and can show the day before.
  const format = (date: string) => formatDate(`${date}T00:00`, "short");
  return first === last ? `on ${format(first)}` : `from ${format(first)} to ${format(last)}`;
}

function ReportsPage() {
  const navigate = Route.useNavigate();
  const search = Route.useSearch();
  const to = search.to ?? storeToday();
  const range = { from: search.from ?? addDays(to, -29), to };
  const invalid = rangeError(range);
  const {
    data: report,
    error,
    refetch,
    isPlaceholderData,
  } = useQuery({ ...salesReportQueryOptions(range), enabled: !invalid });
  const exportCsv = useExportReceipts();
  const retry = () => void refetch();
  const period = report && describePeriod(report.date_from, report.date_to);

  return (
    <div className="space-y-6">
      <PageHeader title="Sales report" description={period && `Sales ${period}.`}>
        <Button variant="outline" asChild>
          <Link to="/dashboard/receipts" search={range}>
            View receipts
          </Link>
        </Button>
        <Button
          disabled={Boolean(invalid) || !report?.sales_count}
          isBusy={exportCsv.isPending}
          onClick={() => exportCsv.mutate(range)}
        >
          {!exportCsv.isPending && <Download />}
          {exportCsv.isPending ? "Exporting..." : "Export CSV"}
        </Button>
      </PageHeader>
      <ReportFilters
        range={range}
        onChange={(patch) =>
          void navigate({ search: (current) => ({ ...current, ...patch }), replace: true })
        }
      />
      <FormStatus error={invalid ?? exportCsv.error?.message} />

      {error ? (
        <ErrorState title="Couldn't load the report" message={error.message} onRetry={retry} />
      ) : (
        <div
          aria-busy={isPlaceholderData}
          className={cn("space-y-4 transition-opacity", isPlaceholderData && "opacity-60")}
        >
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard
              label="Total sales"
              icon={Banknote}
              value={report && formatMoney(report.revenue)}
            />
            <StatCard
              label="Transactions"
              icon={Receipt}
              value={report?.sales_count.toLocaleString("en-US")}
            />
            <StatCard
              label="Average sale"
              icon={ShoppingBag}
              value={report && formatMoney(report.average_sale)}
            />
          </div>
          {/* A line needs at least two days. */}
          {report?.days.length !== 1 && (
            <DailySalesChart days={report?.days} error={null} onRetry={retry} period={period} />
          )}
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <PaymentMethodChart days={report?.days} period={period} />
            {report && <BestSellers products={report.best_sellers} />}
          </div>
        </div>
      )}
    </div>
  );
}
