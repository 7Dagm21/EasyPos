import { cn } from "cn";
import { Package } from "lucide-react";
import type { StoredImage } from "@/lib/images";

interface ProductThumbnailProps {
  image: StoredImage | null;
  /** Sets the size. */
  className: string;
}

/** A product's cover, or an icon without one. All of it is shown, never cut off. Show the product's name next to it. */
export function ProductThumbnail({ image, className }: ProductThumbnailProps) {
  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden rounded-lg",
        image ? "border bg-white" : "bg-muted",
        className,
      )}
    >
      {image ? (
        <img src={image.thumbnail_url} alt="" loading="lazy" className="size-full object-contain" />
      ) : (
        <Package className="size-1/3 text-muted-foreground/60" aria-hidden="true" />
      )}
    </div>
  );
}
