import { Container } from "@/components/container";
import { Reveal } from "@/components/reveal";
import { StartButton } from "@/components/start-button";

/** A card with the logo's two colors as its background: navy, with a green sweep at the bottom. */
export function Callout() {
  return (
    <Container className="py-20 lg:py-24">
      <section className="relative overflow-hidden rounded-2xl bg-primary px-6 pt-14 pb-28 text-center text-white shadow-[0_12px_32px_rgb(11_46_107/0.18)] lg:pt-20 lg:pb-40">
        <Reveal className="flex flex-col items-center">
          <h2 className="text-3xl font-semibold tracking-[-0.025em] text-balance sm:text-[2.75rem] sm:leading-[1.1]">
            Make your first sale today
          </h2>
          <p className="mt-4 mb-8 max-w-lg text-lg text-balance text-white/80">
            It works in the browser of the phone, tablet, or computer you already have.
          </p>
          <StartButton className="bg-brand text-brand-foreground hover:bg-brand/85 focus-visible:ring-white/70" />
        </Reveal>
        <Reveal delay={150} className="absolute inset-x-0 bottom-0" aria-hidden="true">
          <svg
            viewBox="0 0 1200 100"
            preserveAspectRatio="none"
            className="block h-20 w-full fill-brand lg:h-32"
          >
            <path d="M0 45 C 300 105, 800 95, 1200 0 V 100 H 0 Z" />
          </svg>
        </Reveal>
      </section>
    </Container>
  );
}
