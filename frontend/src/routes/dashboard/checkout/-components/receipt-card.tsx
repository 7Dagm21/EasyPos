import { CircleCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { paymentLabel } from "@/lib/payment-methods";
import { formatDateTime, formatMoney } from "@/lib/utils";
import type { Sale } from "../-type";

interface ReceiptCardProps {
  sale: Sale;
  onNewSale: () => void;
}

/** Takes the place of the cart after a sale, until the next one starts. */
export function ReceiptCard({ sale, onNewSale }: ReceiptCardProps) {
  const facts = [
    ["Date", formatDateTime(sale.created_at)],
    ["Cashier", sale.cashier_username],
    ["Customer", sale.customer_name || "Walk-in"],
    ["Paid with", paymentLabel(sale.payment_method)],
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle role="status" className="flex items-center gap-2">
          <CircleCheck className="size-5 text-success" aria-hidden="true" />
          Sale complete
        </CardTitle>
        <CardDescription className="break-words">{sale.receipt_number}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <dl className="space-y-1">
          {facts.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-3">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="min-w-0 text-right break-words">{value}</dd>
            </div>
          ))}
        </dl>
        <ul className="space-y-2 border-y py-3">
          {sale.items.map((item) => (
            <li key={item.sku} className="flex justify-between gap-3">
              <span className="min-w-0 break-words">
                {item.quantity} × {item.name}
              </span>
              <span className="shrink-0 tabular-nums">
                {formatMoney(item.subtotal, sale.currency)}
              </span>
            </li>
          ))}
        </ul>
        <div className="flex items-baseline justify-between gap-2">
          <span className="font-medium">Paid</span>
          <span className="text-xl font-semibold tabular-nums">
            {formatMoney(sale.total, sale.currency)}
          </span>
        </div>
        <Button size="lg" className="h-12 w-full text-base" onClick={onNewSale}>
          New sale
        </Button>
      </CardContent>
    </Card>
  );
}
