import { Link } from "@tanstack/react-router";
import { Container } from "@/components/container";
import { Button } from "@/components/ui/button";
import pointOfSale from "./images/point-of-sale.webp";
import { PaperReceipt } from "./paper-receipt";
import { StartButton } from "./start-button";

export function Hero() {
  return (
    <section className="overflow-x-clip">
      <Container className="flex flex-col items-center pt-14 text-center lg:pt-20">
        <h1 className="max-w-4xl text-[2.75rem] leading-[1.04] font-semibold tracking-[-0.035em] text-balance sm:text-6xl lg:text-7xl">
          The checkout that keeps count for you
        </h1>
        <p className="mt-6 max-w-xl text-lg leading-relaxed text-pretty text-muted-foreground">
          EasyPOS takes the sale, lowers your stock, prints the receipt, and tells you at closing
          whether the cash adds up.
        </p>
        <div className="mt-9 flex flex-wrap justify-center gap-3">
          <StartButton />
          <Button size="lg" variant="outline" className="h-12 px-6 text-base" asChild>
            <Link to="/products">Browse products</Link>
          </Button>
        </div>
        {/* The receipt hangs over the edge of the screen it was printed from. */}
        <div className="relative mt-14 w-full max-w-5xl pb-64 sm:pb-12 lg:mt-16">
          <img
            src={pointOfSale}
            width={2000}
            height={1322}
            fetchPriority="high"
            alt="The point of sale, with coffee, bread, and honey in the cart and a button to charge 1,220 ETB"
            className="h-auto w-full rounded-xl border border-input shadow-[0_24px_50px_rgb(11_46_107/0.16)]"
          />
          <PaperReceipt className="absolute bottom-0 left-1/2 w-64 -translate-x-1/2 text-left sm:left-4 sm:translate-x-0 lg:w-72 xl:-left-14" />
        </div>
      </Container>
    </section>
  );
}
