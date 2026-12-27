import { Container } from "@/components/container";
import { Reveal } from "@/components/reveal";
import { cn } from "@/lib/utils";
import closed from "./images/closed.webp";
import count from "./images/count.webp";
import lowTable from "./images/low-table.webp";
import payments from "./images/payments.webp";
import receiptList from "./images/receipt-list.webp";
import receipt from "./images/receipt.webp";
import salesChart from "./images/sales-chart.webp";
import stockChart from "./images/stock-chart.webp";
import total from "./images/total.webp";
import { Stage } from "./stage";

/** The footer links to these by their id. */
const MOMENTS = [
  {
    id: "stock",
    title: "When a shelf runs low",
    text: "Every sale lowers the stock by itself. EasyPOS lists what is running out, so you reorder before a customer asks for it.",
    alt: "A chart of stock added and sold each day, and the list of products that are low in stock",
    tone: "blue",
    shots: [
      { src: stockChart, width: 1272, height: 636, className: "top-[9%] left-[6%] w-[80%]" },
      { src: lowTable, width: 1272, height: 340, className: "right-[5%] bottom-[10%] w-[84%]" },
    ],
  },
  {
    id: "receipts",
    title: "When a customer comes back",
    text: "Look up the sale by name, receipt number, or date. Open it to see what they bought, and print it again.",
    alt: "The list of past sales, and one of its receipts for coffee, bread, and honey",
    tone: "green",
    shots: [
      { src: receiptList, width: 1276, height: 586, className: "top-[9%] left-[6%] w-[82%]" },
      { src: receipt, width: 896, height: 828, className: "right-[6%] bottom-[7%] w-[54%]" },
    ],
  },
  {
    id: "closing",
    title: "When the day ends",
    text: "Enter the cash you started with, and count it again at the end. You see at once if any is missing or extra, and on whose shift.",
    alt: "Entering the counted cash, and the closed shift: 2,975 ETB expected, 2,955 ETB counted, 20 ETB short",
    tone: "blue",
    shots: [
      { src: count, width: 896, height: 680, className: "top-[6%] left-1/2 w-[58%] -translate-x-1/2" },
      { src: closed, width: 1272, height: 348, className: "bottom-[6%] left-[8%] w-[84%]" },
    ],
  },
  {
    id: "reports",
    title: "When the week is over",
    text: "See what you sold each day, how people paid, and which products brought in the most. Take it with you as a CSV file.",
    alt: "The sales of one week: a chart per day, the total, and the payment methods",
    tone: "green",
    shots: [
      { src: salesChart, width: 1272, height: 636, className: "top-[6%] left-[6%] w-[80%]" },
      { src: payments, width: 1272, height: 636, className: "right-[5%] bottom-[6%] w-[56%]" },
      { src: total, width: 404, height: 216, className: "bottom-[6%] left-[6%] w-[30%]" },
    ],
  },
] as const;

/** Text beside a screenshot. The sides swap from one moment to the next; on phones the text is first. */
export function Showcase() {
  return (
    <Container className="py-20 lg:py-28">
      <Reveal>
        <h2 className="mx-auto max-w-2xl text-center text-3xl font-semibold tracking-[-0.025em] text-balance sm:text-[2.75rem] sm:leading-[1.1]">
          For the moments when a notebook isn&apos;t enough
        </h2>
      </Reveal>
      <div className="mt-14 space-y-20 lg:mt-20 lg:space-y-28">
        {MOMENTS.map(({ id, title, text, alt, tone, shots }, index) => {
          const isImageFirst = index % 2 === 1;
          return (
            <section
              key={id}
              id={id}
              className={cn(
                "grid scroll-mt-24 items-center gap-7 lg:gap-14",
                isImageFirst
                  ? "lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]"
                  : "lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]",
              )}
            >
              <Reveal className={cn("text-center", isImageFirst && "lg:order-last")}>
                <h3 className="text-2xl font-semibold tracking-tight text-balance">{title}</h3>
                <p className="mx-auto mt-3 max-w-md text-base leading-relaxed text-pretty text-muted-foreground">
                  {text}
                </p>
              </Reveal>
              <Stage alt={alt} tone={tone} shots={shots} />
            </section>
          );
        })}
      </div>
    </Container>
  );
}
