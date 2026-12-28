import { Link } from "@tanstack/react-router";
import { Container } from "@/components/container";
import { HeroBackground } from "@/components/hero-background";
import { HeroTitle } from "@/components/hero-title";
import { Reveal } from "@/components/reveal";
import { StartButton } from "@/components/start-button";
import { Button } from "@/components/ui/button";
import cart from "./images/cart.webp";
import products from "./images/products.webp";
import { PaperReceipt } from "./paper-receipt";

/** Follows the outline of the cards, which have gaps between them. */
const SHOT_CLASS = "h-auto w-full drop-shadow-[0_0.5rem_0.75rem_rgb(11_46_107/0.12)]";

export function Hero() {
  return (
    <section className="relative isolate overflow-x-clip">
      <HeroBackground />
      <Container className="flex flex-col items-center pt-14 pb-20 text-center lg:pt-20 lg:pb-24">
        <Reveal>
          <HeroTitle className="text-[2.75rem] lg:text-7xl">
            The checkout that keeps count for you
          </HeroTitle>
        </Reveal>
        <Reveal
          delay={120}
          className="mt-4 max-w-xl text-lg leading-relaxed text-pretty text-muted-foreground"
        >
          EasyPOS takes the sale, lowers your stock, prints the receipt, and tells you at closing
          whether the cash adds up.
        </Reveal>
        <Reveal delay={240} className="mt-9 flex flex-wrap justify-center gap-3">
          <StartButton />
          <Button size="lg" variant="outline" className="h-12 px-6 text-base" asChild>
            <Link to="/products">Browse products</Link>
          </Button>
        </Reveal>
        {/* One sale: the receipt, the products, and the cart. On narrow screens the receipt hangs over the edge. */}
        <Reveal
          delay={360}
          className="mt-14 grid w-full items-center gap-6 rounded-3xl bg-[linear-gradient(115deg,#b9d0f7,#dfe9fc_45%,#b4e6c7)] p-5 sm:grid-cols-[16rem_minmax(0,1fr)] sm:p-7 lg:mt-16 lg:grid-cols-[17rem_minmax(0,1fr)_17rem] lg:gap-7 lg:p-9"
        >
          <PaperReceipt className="mx-auto w-64 text-left max-sm:order-last max-sm:-mb-14 sm:-mb-20 sm:w-full sm:self-end lg:mb-0 lg:self-center" />
          <img
            src={products}
            width={1268}
            height={1064}
            fetchPriority="high"
            alt="Products at the point of sale, with their prices and stock"
            className={SHOT_CLASS}
          />
          <img
            src={cart}
            width={640}
            height={1146}
            alt="The cart, with coffee, bread, and honey, and a button to charge 1,220 ETB"
            className={`${SHOT_CLASS} max-lg:hidden`}
          />
        </Reveal>
      </Container>
    </section>
  );
}
