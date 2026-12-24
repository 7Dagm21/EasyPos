import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatMoney } from "@/lib/utils";
import type { Sale } from "@/routes/dashboard/checkout/-type";

export function SalesTable({ sales }: { sales: Sale[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Receipt #</TableHead>
          <TableHead>Cashier</TableHead>
          <TableHead>Method</TableHead>
          <TableHead>Items</TableHead>
          <TableHead className="text-right">Total</TableHead>
          <TableHead className="text-right">Timestamp</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {sales.map((sale) => (
          <TableRow key={sale.id}>
            <TableCell className="font-mono text-xs">{sale.receipt_number}</TableCell>
            <TableCell>{sale.cashier_username}</TableCell>
            <TableCell>
              <Badge variant="outline" className="uppercase">
                {sale.payment_method}
              </Badge>
            </TableCell>
            <TableCell className="max-w-xs truncate text-xs text-muted-foreground">
              {sale.items.map((item) => `${item.name} x${item.quantity}`).join(", ")}
            </TableCell>
            <TableCell className="text-right font-medium">
              {formatMoney(sale.total, sale.currency)}
            </TableCell>
            <TableCell className="text-right text-xs text-muted-foreground">
              {new Date(sale.created_at).toLocaleString()}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
