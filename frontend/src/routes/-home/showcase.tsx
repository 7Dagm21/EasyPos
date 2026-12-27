import { Container } from "@/components/container";
import { cn } from "@/lib/utils";
import receiptsPhone from "./images/receipts-phone.webp";
import receipts from "./images/receipts.webp";
import reportsPhone from "./images/reports-phone.webp";
import reports from "./images/reports.webp";
import shiftsPhone from "./images/shifts-phone.webp";
import shifts from "./images/shifts.webp";
import stockPhone from "./images/stock-phone.webp";
import stock from "./images/stock.webp";

/** The footer links to these by their id. */
const MOMENTS = [
  {
    id: "stock",
    title: "When a shelf runs low",
    text: "Every sale lowers the stock by itself. EasyPOS lists what is running out, so you reorder before a customer asks for it.",
    alt: "The inventory page, listing the products that are low in stock",
    wide: stock,
    phone: stockPhone,
    height: 810,
  },
  {
    id: "receipts",
    title: "When a customer comes back",
    text: "Look up the sale by name, receipt number, or date. Open it to see what they bought, and print it again.",
    alt: "The receipts page, showing the past purchases of one customer",
    wide: receipts,
    phone: receiptsPhone,
    height: 1000,
  },
  {
    id: "closing",
    title: "When the day ends",
    text: "Enter the cash you started with, and count it again at the end. You see at once if any is missing or extra, and on whose shift.",
    alt: "A closed shift: 1,755 ETB expected, 1,735 ETB counted, 20 ETB short",
    wide: shifts,
    phone: shiftsPhone,
    height: 260,
  },
  {
    id: "reports",
    title: "When the week is over",
    text: "See what you sold each day, how people paid, and which products brought in the most. Take it with you as a CSV file.",
    alt: "The sales report of one week, with total sales and a chart of sales per day",
    wide: reports,
    phone: reportsPhone,
    height: 1000,
  },
] as const;

/** Text beside a screenshot. The sides swap from one moment to the next; on phones the text is first. */
export function Showcase() {
  return (
    <Container className="py-20 lg:py-28">
      <h2 className="mx-auto max-w-2xl text-center text-3xl font-semibold tracking-[-0.025em] text-balance sm:text-[2.75rem] sm:leading-[1.1]">
        For the moments when a notebook isn&apos;t enough
      </h2>
      <div className="mt-14 space-y-20 lg:mt-20 lg:space-y-28">
        {MOMENTS.map(({ id, title, text, alt, wide, phone, height }, index) => {
          const isImageFirst = index % 2 === 1;
          return (
            <section
              key={id}
              id={id}
              className={cn(
                "grid scroll-mt-24 items-center gap-7 lg:gap-14",
                isImageFirst
                  ? "lg:grid-cols-[minmax(0,8fr)_minmax(0,5fr)]"
                  : "lg:grid-cols-[minmax(0,5fr)_minmax(0,8fr)]",
              )}
            >
              <div className={cn("text-center", isImageFirst && "lg:order-last")}>
                <h3 className="text-2xl font-semibold tracking-tight text-balance">{title}</h3>
                <p className="mx-auto mt-3 max-w-md text-base leading-relaxed text-pretty text-muted-foreground">
                  {text}
                </p>
              </div>
              <picture>
                <source media="(max-width: 40rem)" srcSet={phone} />
                <img
                  src={wide}
                  width={1600}
                  height={height}
                  loading="lazy"
                  alt={alt}
                  className="h-auto w-full rounded-xl border border-input"
                />
              </picture>
            </section>
          );
        })}
      </div>
    </Container>
  );
}
