import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ReceiptText } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { ErrorState } from "@/components/error-state";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDateTime, formatMoney } from "@/lib/utils";
import { receiptsQueryOptions } from "@/routes/dashboard/receipts/-queries";

const RECENT_COUNT = 5;

/** The latest receipts of the store, each linking to its page. */
export function RecentSales() {
  const { data, error, refetch } = useQuery(receiptsQueryOptions({}));
  if (error && !data) {
    return (
      <ErrorState
        title="Couldn't load recent sales"
        message={error.message}
        onRetry={() => void refetch()}
      />
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Recent sales</CardTitle>
        <CardDescription>The latest sales in your store.</CardDescription>
        <CardAction>
          <Button variant="outline" size="sm" asChild>
            <Link to="/dashboard/receipts">View receipts</Link>
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        {!data ? (
          <Skeleton className="h-48" />
        ) : data.results.length === 0 ? (
          <EmptyState icon={ReceiptText} title="No sales yet" />
        ) : (
          <ul className="divide-y">
            {data.results.slice(0, RECENT_COUNT).map((sale) => (
              <li
                key={sale.id}
                className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <Link
                    to="/dashboard/receipts/$receiptNumber"
                    params={{ receiptNumber: sale.receipt_number }}
                    className="font-medium break-words text-primary underline-offset-4 hover:underline"
                  >
                    {sale.receipt_number}
                  </Link>
                  <p className="break-words text-muted-foreground">
                    {formatDateTime(sale.created_at, "medium")}, {sale.cashier_username}
                  </p>
                </div>
                <span className="shrink-0 font-medium tabular-nums">
                  {formatMoney(sale.total, sale.currency)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
