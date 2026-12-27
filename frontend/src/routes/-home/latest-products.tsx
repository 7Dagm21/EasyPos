import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Container } from "@/components/container";
import { ProductCard } from "@/components/product-card";
import { Reveal } from "@/components/reveal";
import { Button } from "@/components/ui/button";
import { catalogQueryOptions } from "@/routes/products/-queries";

const COUNT = 4;

/** The newest real products. Left out while there are none, or when they can't be loaded. */
export function LatestProducts() {
  const { data } = useQuery(catalogQueryOptions({}));
  if (!data?.results.length) {
    return null;
  }
  return (
    <Container className="py-20 lg:py-24">
      <Reveal className="text-center">
        <h2 className="text-3xl font-semibold tracking-[-0.025em]">New in the shops</h2>
        <p className="mt-2 text-base text-muted-foreground">
          What stores on EasyPOS added most recently.
        </p>
      </Reveal>
      <ul className="mt-10 flex flex-wrap justify-center gap-4">
        {data.results.slice(0, COUNT).map((product, index) => (
          <li
            key={product.id}
            className="w-full sm:w-[calc((100%-1rem)/2)] lg:w-[calc((100%-3rem)/4)]"
          >
            <Reveal delay={index * 120} className="h-full">
              <ProductCard product={product} />
            </Reveal>
          </li>
        ))}
      </ul>
      <div className="mt-10 text-center">
        <Button size="lg" variant="outline" className="h-12 px-6 text-base" asChild>
          <Link to="/products">See all products</Link>
        </Button>
      </div>
    </Container>
  );
}
