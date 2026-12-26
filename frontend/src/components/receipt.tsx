import { Card, CardContent } from "@/components/ui/card";
import { paymentLabel } from "@/lib/payment-methods";
import type { Sale } from "@/lib/sale";
import { formatDateTime, formatMoney } from "@/lib/utils";

/** A sale as the customer gets it. It is the only part of its page that is printed. */
export function Receipt({ sale }: { sale: Sale }) {
  const facts = [
    ["Date", formatDateTime(sale.created_at, "medium")],
    ["Cashier", sale.cashier_username],
    ["Customer", sale.customer_name || "Walk-in"],
    ["Paid with", paymentLabel(sale.payment_method)],
  ];

  return (
    // A receipt roll is 80mm wide. On wider paper the receipt keeps that size.
    <Card className="print:mx-auto print:max-w-[80mm] print:overflow-visible print:py-0 print:text-black print:ring-0">
      <CardContent className="space-y-4 print:px-0">
        <div className="space-y-1 text-center">
          <p className="text-lg font-semibold break-words">{sale.store_name}</p>
          <p className="break-words text-muted-foreground print:text-black">
            {sale.receipt_number}
          </p>
        </div>
        <dl className="space-y-1">
          {facts.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-3">
              <dt className="shrink-0 text-muted-foreground print:text-black">{label}</dt>
              <dd className="min-w-0 text-right break-words">{value}</dd>
            </div>
          ))}
        </dl>
        <ul className="space-y-2 border-y py-3 print:border-black">
          {sale.items.map((item) => (
            <li key={item.sku} className="flex justify-between gap-3 break-inside-avoid">
              <div className="min-w-0">
                <p className="break-words">{item.name}</p>
                <p className="text-muted-foreground tabular-nums print:text-black">
                  {item.quantity} × {formatMoney(item.unit_price, sale.currency)}
                </p>
              </div>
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
      </CardContent>
    </Card>
  );
}
