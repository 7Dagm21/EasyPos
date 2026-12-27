import { createFileRoute, Link } from "@tanstack/react-router";
import { Container } from "@/components/container";
import { Button } from "@/components/ui/button";
import { StartButton } from "../-home/start-button";

export const Route = createFileRoute("/about/")({
  component: AboutPage,
});

const PROMISES = [
  {
    title: "The stock is what you really have",
    text: "A sale and its stock change are saved together or not at all, and stock can never go below zero.",
  },
  {
    title: "Every change has a name on it",
    text: "Sales, deliveries, and corrections are kept with who made them and when, so you can always look back.",
  },
  {
    title: "People see what their job needs",
    text: "Cashiers sell and look things up. Only managers and the owner see reports, change prices, and manage the team.",
  },
  {
    title: "Your numbers are yours",
    text: "Receipts and sales reports download as CSV files, which open in any spreadsheet.",
  },
] as const;

function AboutPage() {
  return (
    <div className="text-center">
      <Container className="py-16 lg:py-24">
        <h1 className="mx-auto max-w-4xl text-[2.5rem] leading-[1.06] font-semibold tracking-[-0.035em] text-balance sm:text-6xl">
          Made for shops that still count by hand
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-pretty text-muted-foreground">
          EasyPOS is a point of sale for small shops. It runs in the browser, and it does the
          counting that usually happens in a notebook after closing.
        </p>
      </Container>

      <section className="border-y bg-card">
        <Container className="py-16 lg:py-20">
          <h2 className="text-3xl font-semibold tracking-[-0.025em]">Why it exists</h2>
          <div className="mx-auto mt-6 max-w-2xl space-y-5 text-lg leading-relaxed text-pretty text-muted-foreground">
            <p>
              On paper, a sale has to be written down three times: what was sold, what is left on
              the shelf, and what should be in the cash box. Miss one, and the day no longer adds
              up.
            </p>
            <p>
              In EasyPOS, you press Charge once. The sale, the stock, and the cash are all updated
              together.
            </p>
          </div>
        </Container>
      </section>

      <Container className="py-16 lg:py-24">
        <h2 className="text-3xl font-semibold tracking-[-0.025em]">What you can count on</h2>
        <dl className="mx-auto mt-12 grid max-w-5xl gap-x-16 gap-y-12 md:grid-cols-2">
          {PROMISES.map(({ title, text }) => (
            <div key={title}>
              <dt className="text-xl font-semibold tracking-tight text-balance">{title}</dt>
              <dd className="mx-auto mt-2 max-w-md text-base leading-relaxed text-pretty text-muted-foreground">
                {text}
              </dd>
            </div>
          ))}
        </dl>
        <div className="mt-16 flex flex-wrap justify-center gap-3">
          <StartButton />
          <Button size="lg" variant="outline" className="h-12 px-6 text-base" asChild>
            <Link to="/products">Browse products</Link>
          </Button>
        </div>
      </Container>
    </div>
  );
}
