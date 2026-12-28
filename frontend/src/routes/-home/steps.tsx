import { PackagePlus, ScanBarcode, Store } from "lucide-react";
import { IconCardSection } from "@/components/icon-card-section";

const STEPS = [
  {
    icon: Store,
    title: "Create your account",
    text: "Your first store comes with it. Add more stores later if you have them.",
  },
  {
    icon: PackagePlus,
    title: "Add what you sell",
    text: "A name, a price, and how many you have. Pictures and barcodes are optional.",
  },
  {
    icon: ScanBarcode,
    title: "Start selling",
    text: "Scan or tap, choose how they paid, and hand over the receipt.",
  },
] as const;

export function Steps() {
  return (
    <IconCardSection
      title="Set up in three steps"
      cards={STEPS}
      isOrdered
      gridClassName="lg:grid-cols-3"
    />
  );
}
