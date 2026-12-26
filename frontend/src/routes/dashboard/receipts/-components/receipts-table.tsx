import { Link } from "@tanstack/react-router";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { paymentLabel } from "@/lib/payment-methods";
import type { Sale } from "@/lib/sale";
import { formatDateTime, formatMoney } from "@/lib/utils";

function countUnits(sale: Sale): string {
  const units = sale.items.reduce((sum, item) => sum + item.quantity, 0);
  return `${units} ${units === 1 ? "item" : "items"}`;
}

export function ReceiptsTable({ receipts }: { receipts: Sale[] }) {
  return (
    <Card className="py-0">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="pl-4">Receipt</TableHead>
            <TableHead className="hidden sm:table-cell">Customer</TableHead>
            <TableHead className="hidden lg:table-cell">Cashier</TableHead>
            <TableHead className="pr-4 text-right">Total</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {receipts.map((receipt) => (
            <TableRow key={receipt.id}>
              <TableCell className="py-3 pl-4 whitespace-normal">
                <Link
                  to="/dashboard/receipts/$receiptNumber"
                  params={{ receiptNumber: receipt.receipt_number }}
                  className="font-medium break-words text-primary underline-offset-4 hover:underline"
                >
                  {receipt.receipt_number}
                </Link>
                <p className="text-muted-foreground">{formatDateTime(receipt.created_at, "medium")}</p>
                <p className="break-words text-muted-foreground sm:hidden">
                  {receipt.customer_name || "Walk-in"}
                </p>
              </TableCell>
              <TableCell className="hidden break-words whitespace-normal sm:table-cell">
                {receipt.customer_name || <span className="text-muted-foreground">Walk-in</span>}
              </TableCell>
              <TableCell className="hidden break-words whitespace-normal lg:table-cell">
                {receipt.cashier_username}
              </TableCell>
              <TableCell className="pr-4 text-right tabular-nums">
                <p className="font-medium">{formatMoney(receipt.total, receipt.currency)}</p>
                <p className="text-muted-foreground">
                  {countUnits(receipt)}, {paymentLabel(receipt.payment_method).toLowerCase()}
                </p>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}
