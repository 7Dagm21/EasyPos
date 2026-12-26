import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { Images } from "lucide-react";
import { useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import type { StoredImage } from "@/lib/images";
import type { Product } from "../-type";

interface ProductGalleryProps {
  product: Product;
  /** Offer to add pictures when there are none. */
  canManage: boolean;
}

/** One large picture, with small ones to choose from. */
export function ProductGallery({ product, canManage }: ProductGalleryProps) {
  const images = [product.cover_image, ...product.images].filter(
    (image): image is StoredImage => image !== null,
  );
  const [chosenId, setChosenId] = useState<number>();
  const shown = images.find(({ id }) => id === chosenId) ?? images[0];
  if (!shown) {
    return (
      <EmptyState icon={Images} title="No pictures yet">
        {canManage && (
          <Button size="sm" variant="outline" className="mt-2" asChild>
            <Link
              to="/dashboard/products/$productId/edit"
              params={{ productId: String(product.id) }}
            >
              Add pictures
            </Link>
          </Button>
        )}
      </EmptyState>
    );
  }

  return (
    <div className="space-y-3">
      <img
        src={shown.url}
        alt={product.name}
        className="aspect-square w-full max-w-96 rounded-lg border bg-white object-contain"
      />
      {images.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {images.map((image, index) => (
            <button
              key={image.id}
              type="button"
              aria-label={`Show picture ${index + 1} of ${images.length}`}
              aria-pressed={image.id === shown.id}
              onClick={() => setChosenId(image.id)}
              className={cn(
                "size-16 cursor-pointer overflow-hidden rounded-md border-2 border-border bg-white outline-none focus-visible:ring-2 focus-visible:ring-ring",
                image.id === shown.id && "border-primary",
              )}
            >
              <img src={image.thumbnail_url} alt="" className="size-full object-contain" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
