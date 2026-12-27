import { useQuery } from "@tanstack/react-query";
import { cn } from "cn";
import { History } from "lucide-react";
import { useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { ErrorState } from "@/components/error-state";
import { Pagination } from "@/components/pagination";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDateTime, formatMoney } from "@/lib/utils";
import { SHIFTS_PAGE_SIZE } from "../-api";
import { shiftsQueryOptions } from "../-queries";
import type { Shift } from "../-type";
import { VarianceBadge } from "./variance-badge";

export function ShiftHistory() {
  const [page, setPage] = useState(1);
  const { data, error, refetch, isPlaceholderData } = useQuery(shiftsQueryOptions(page));

  if (error) {
    return (
      <ErrorState
        title="Couldn't load the shifts"
        message={error.message}
        onRetry={() => void refetch()}
      />
    );
  }
  if (!data) {
    return <Skeleton className="h-60 rounded-2xl" />;
  }
  if (data.count === 0) {
    return <EmptyState icon={History} title="No shifts yet" />;
  }
  return (
    <div
      aria-busy={isPlaceholderData}
      className={cn("space-y-4 transition-opacity", isPlaceholderData && "opacity-60")}
    >
      <ShiftTable shifts={data.results} />
      <Pagination
        label="Shift pages"
        page={page}
        pageSize={SHIFTS_PAGE_SIZE}
        total={data.count}
        onChange={setPage}
      />
    </div>
  );
}

function ShiftTable({ shifts }: { shifts: Shift[] }) {
  return (
    <Card className="py-0">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="pl-4">Shift</TableHead>
            <TableHead className="hidden text-right sm:table-cell">Sales</TableHead>
            <TableHead className="hidden text-right lg:table-cell">Expected</TableHead>
            <TableHead className="hidden text-right lg:table-cell">Counted</TableHead>
            <TableHead className="pr-4 text-right">Result</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {shifts.map((shift) => (
            <TableRow key={shift.id}>
              <TableCell className="py-3 pl-4 break-words whitespace-normal">
                <p className="font-medium">{shift.cashier_username}</p>
                <p className="text-muted-foreground">
                  {formatDateTime(shift.opened_at, "medium")}
                  {shift.closed_at && ` to ${formatDateTime(shift.closed_at, "medium")}`}
                </p>
                {shift.notes && <p className="text-muted-foreground">{shift.notes}</p>}
              </TableCell>
              <TableCell className="hidden text-right tabular-nums sm:table-cell">
                {shift.sales_count}
              </TableCell>
              <TableCell className="hidden text-right tabular-nums lg:table-cell">
                {shift.closed_at ? formatMoney(shift.expected_cash) : "—"}
              </TableCell>
              <TableCell className="hidden text-right tabular-nums lg:table-cell">
                {shift.closed_at ? formatMoney(shift.counted_cash) : "—"}
              </TableCell>
              <TableCell className="pr-4 text-right">
                {shift.closed_at ? (
                  <VarianceBadge variance={shift.variance} />
                ) : (
                  <Badge variant="secondary">Open</Badge>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}
