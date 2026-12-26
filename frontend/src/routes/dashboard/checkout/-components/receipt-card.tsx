import { CircleCheck, Printer } from "lucide-react";
import { Receipt } from "@/components/receipt";
import { Button } from "@/components/ui/button";
import type { Sale } from "@/lib/sale";

interface ReceiptCardProps {
  sale: Sale;
  onNewSale: () => void;
}

/** Takes the place of the cart after a sale, until the next one starts. */
export function ReceiptCard({ sale, onNewSale }: ReceiptCardProps) {
  return (
    <div className="space-y-4">
      <p role="status" className="flex items-center gap-2 font-medium print:hidden">
        <CircleCheck className="size-5 text-success" aria-hidden="true" />
        Sale complete
      </p>
      <Receipt sale={sale} />
      <div className="space-y-2 print:hidden">
        <Button size="lg" className="h-12 w-full text-base" onClick={onNewSale}>
          New sale
        </Button>
        <Button
          size="lg"
          variant="outline"
          className="h-12 w-full text-base"
          onClick={() => window.print()}
        >
          <Printer />
          Print receipt
        </Button>
      </div>
    </div>
  );
}
