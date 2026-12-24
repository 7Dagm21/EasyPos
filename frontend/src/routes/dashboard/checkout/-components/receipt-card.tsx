import { ReceiptText } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatMoney } from "@/lib/utils";
import type { Sale } from "../-type";

export function ReceiptCard({ sale }: { sale: Sale }) {
  return (
    <Card className="border-primary/40 bg-muted/20">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <ReceiptText className="h-4 w-4" />
          Receipt Issued
        </CardTitle>
        <CardDescription className="font-mono text-xs">{sale.receipt_number}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2 text-xs">
        <div className="flex justify-between text-muted-foreground">
          <span>Cashier: {sale.cashier_username}</span>
          <span className="uppercase">{sale.payment_method}</span>
        </div>
        <div className="divide-y border-y py-1">
          {sale.items.map((item) => (
            <div key={item.sku} className="flex justify-between py-1">
              <span>
                {item.name} x{item.quantity}
              </span>
              <span>{formatMoney(item.subtotal, sale.currency)}</span>
            </div>
          ))}
        </div>
        <div className="flex justify-between text-sm font-semibold">
          <span>Paid</span>
          <span>{formatMoney(sale.total, sale.currency)}</span>
        </div>
      </CardContent>
    </Card>
  );
}
