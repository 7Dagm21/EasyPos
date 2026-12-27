import type { LucideIcon } from "lucide-react";
import { Container } from "@/components/container";
import { Reveal } from "@/components/reveal";
import { cn } from "@/lib/utils";

interface IconCard {
  icon: LucideIcon;
  title: string;
  text: string;
}

interface IconCardSectionProps {
  title: string;
  cards: readonly IconCard[];
  /** The cards are steps to follow in order. */
  isOrdered?: boolean;
  /** Sets the columns. */
  gridClassName: string;
}

/** White cards with an icon on the left, on a tinted panel. */
export function IconCardSection({ title, cards, isOrdered, gridClassName }: IconCardSectionProps) {
  const List = isOrdered ? "ol" : "ul";
  return (
    <Container>
      <section className="rounded-3xl bg-[linear-gradient(115deg,#eaf1fe,#f5f8fe_50%,#e9f8ef)] px-5 py-14 ring-1 ring-primary/5 sm:px-8 lg:px-12 lg:py-20">
        <Reveal>
          <h2 className="text-center text-3xl font-semibold tracking-[-0.025em]">{title}</h2>
        </Reveal>
        <List className={cn("mt-10 grid gap-5 lg:mt-12", gridClassName)}>
          {cards.map(({ icon: Icon, title: cardTitle, text }, index) => (
            <li key={cardTitle}>
              <Reveal
                delay={index * 120}
                className="flex h-full items-start gap-4 rounded-2xl bg-card p-6 text-left shadow-card"
              >
                <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary text-brand">
                  <Icon className="size-6" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-lg font-semibold tracking-tight">{cardTitle}</h3>
                  <p className="mt-1.5 text-base leading-relaxed text-pretty text-muted-foreground">
                    {text}
                  </p>
                </div>
              </Reveal>
            </li>
          ))}
        </List>
      </section>
    </Container>
  );
}
