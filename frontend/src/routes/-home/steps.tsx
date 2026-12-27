import { Container } from "@/components/container";

const STEPS = [
  {
    title: "Create your account",
    text: "Your first store comes with it. Add more stores later if you have them.",
  },
  {
    title: "Add what you sell",
    text: "A name, a price, and how many you have. Pictures and barcodes are optional.",
  },
  {
    title: "Start selling",
    text: "Scan or tap, choose how they paid, and hand over the receipt. Add cashiers when you need help.",
  },
] as const;

export function Steps() {
  return (
    <section className="border-y bg-card">
      <Container className="py-20 text-center lg:py-24">
        <h2 className="text-3xl font-semibold tracking-[-0.025em]">Set up in three steps</h2>
        <ol className="mt-12 grid gap-10 md:grid-cols-3 md:gap-12">
          {STEPS.map(({ title, text }, index) => (
            <li key={title}>
              <span
                aria-hidden="true"
                className="text-6xl font-semibold tracking-tighter text-brand tabular-nums"
              >
                {index + 1}
              </span>
              <h3 className="mt-4 text-xl font-semibold tracking-tight">{title}</h3>
              <p className="mx-auto mt-2 max-w-sm text-pretty text-base leading-relaxed text-muted-foreground">{text}</p>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}
