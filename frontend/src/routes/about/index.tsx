import { createFileRoute, Link } from "@tanstack/react-router";
import { Boxes, FileDown, History, ShieldCheck } from "lucide-react";
import { Container } from "@/components/container";
import { HeroBackground } from "@/components/hero-background";
import { HeroTitle } from "@/components/hero-title";
import { IconCardSection } from "@/components/icon-card-section";
import { Reveal } from "@/components/reveal";
import { StartButton } from "@/components/start-button";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/about/")({
  component: AboutPage,
});

const PROMISES = [
  {
    icon: Boxes,
    title: "The stock is what you really have",
    text: "A sale and its stock change are saved together or not at all, and stock can never go below zero.",
  },
  {
    icon: History,
    title: "Every change has a name on it",
    text: "Sales, deliveries, and corrections are kept with who made them and when, so you can always look back.",
  },
  {
    icon: ShieldCheck,
    title: "People see what their job needs",
    text: "Cashiers sell and look things up. Only managers and the owner see reports, change prices, and manage the team.",
  },
  {
    icon: FileDown,
    title: "Your numbers are yours",
    text: "Receipts and sales reports download as CSV files, which open in any spreadsheet.",
  },
] as const;

function AboutPage() {
  return (
    <div className="bg-card text-center">
      <section className="relative isolate">
        <HeroBackground />
        <Container className="pt-16 pb-16 lg:pt-24 lg:pb-24">
          <Reveal>
            <HeroTitle>Made for shops that still count by hand</HeroTitle>
          </Reveal>
          <Reveal
            delay={120}
            className="mx-auto mt-4 max-w-2xl text-lg leading-relaxed text-pretty text-muted-foreground"
          >
            EasyPOS is a point of sale for small shops. It runs in the browser, and it does the
            counting that usually happens in a notebook after closing.
          </Reveal>
          {/* See-through, so the hero's light continues behind it. */}
          <Reveal
            delay={240}
            className="mx-auto mt-14 max-w-4xl rounded-3xl bg-card/55 px-6 py-10 shadow-[0_1rem_3rem_rgb(11_46_107/0.1)] ring-1 ring-white backdrop-blur-md sm:px-12 lg:mt-16 lg:py-14"
          >
            <h2 className="text-3xl font-semibold tracking-[-0.025em] text-primary">
              Why it exists
            </h2>
            <div className="mx-auto mt-5 max-w-2xl space-y-5 text-lg leading-relaxed text-pretty text-muted-foreground">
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
          </Reveal>
        </Container>
      </section>

      <IconCardSection
        title="What you can count on"
        cards={PROMISES}
        gridClassName="lg:grid-cols-2"
      />

      <Container className="py-16 lg:py-20">
        <Reveal className="flex flex-wrap justify-center gap-3">
          <StartButton />
          <Button size="lg" variant="outline" className="h-12 px-6 text-base" asChild>
            <Link to="/products">Browse products</Link>
          </Button>
        </Reveal>
      </Container>
    </div>
  );
}
