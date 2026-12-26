import { cn } from "cn";
import { useState } from "react";
import type { StoredImage } from "@/lib/images";
import type { Product } from "../-type";

/** One large picture, with small ones to choose from. Nothing for a product without pictures. */
export function ProductGallery({ product }: { product: Product }) {
  const images = [product.cover_image, ...product.images].filter(
    (image): image is StoredImage => image !== null,
  );
  const [chosenId, setChosenId] = useState<number>();
  const shown = images.find(({ id }) => id === chosenId) ?? images[0];
  if (!shown) {
    return null;
  }

  return (
    <div className="space-y-3">
      <img
        src={shown.url}
        alt={product.name}
        className="aspect-square max-h-96 w-full rounded-lg bg-muted object-contain"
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
                "size-16 cursor-pointer overflow-hidden rounded-md border-2 border-transparent bg-muted outline-none focus-visible:ring-2 focus-visible:ring-ring",
                image.id === shown.id && "border-primary",
              )}
            >
              <img src={image.thumbnail_url} alt="" className="size-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
