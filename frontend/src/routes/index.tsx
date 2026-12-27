import { createFileRoute } from "@tanstack/react-router";
import { Callout } from "./-home/callout";
import { Hero } from "./-home/hero";
import { LatestProducts } from "./-home/latest-products";
import { Showcase } from "./-home/showcase";
import { Steps } from "./-home/steps";

export const Route = createFileRoute("/")({
  component: HomePage,
});

/** What EasyPOS is, for someone who has never heard of it. */
function HomePage() {
  return (
    <div className="bg-card">
      <Hero />
      <Showcase />
      <Steps />
      <LatestProducts />
      <Callout />
    </div>
  );
}
