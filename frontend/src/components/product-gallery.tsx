import { cn } from "cn";
import { ChevronLeft, ChevronRight, Images, Pause, Play } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import type { StoredImage } from "@/lib/images";

const SLIDE_MS = 4000;

const prefersLessMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

interface ProductGalleryProps {
  product: { name: string; cover_image: StoredImage | null; images: StoredImage[] };
  /** For the box around the pictures. */
  className?: string;
  /** Shown when there are no pictures, such as a link to add them. */
  children?: ReactNode;
}

/** The product's pictures, sliding by themselves. Swipe, or use the arrows or small pictures. */
export function ProductGallery({ product, className, children }: ProductGalleryProps) {
  const images = [product.cover_image, ...product.images].filter(
    (image): image is StoredImage => image !== null,
  );
  const count = images.length;
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(() => !prefersLessMotion());
  const [isHovered, setIsHovered] = useState(false);

  /** Scrolls to a picture; `index` follows the scrolling. Goes around at both ends. */
  function show(next: number) {
    const box = track.current;
    box?.scrollTo({
      left: ((next + count) % count) * box.clientWidth,
      behavior: prefersLessMotion() ? "auto" : "smooth",
    });
  }

  // Starts over whenever the picture changes, so one chosen by hand stays for the full time.
  useEffect(() => {
    if (!isPlaying || isHovered || count < 2) {
      return;
    }
    const timer = window.setInterval(() => show(index + 1), SLIDE_MS);
    return () => window.clearInterval(timer);
  }, [isPlaying, isHovered, index, count]);

  if (count === 0) {
    return (
      <EmptyState icon={Images} title="No pictures yet">
        {children}
      </EmptyState>
    );
  }

  return (
    <section
      aria-roledescription="carousel"
      aria-label={`Pictures of ${product.name}`}
      className={cn("max-w-96 space-y-3", className)}
    >
      <div
        className="relative"
        onPointerEnter={(event) => setIsHovered(event.pointerType === "mouse")}
        onPointerLeave={() => setIsHovered(false)}
      >
        <div
          ref={track}
          onScroll={({ currentTarget: box }) =>
            setIndex(Math.round(box.scrollLeft / Math.max(box.clientWidth, 1)))
          }
          className="flex snap-x snap-mandatory overflow-x-auto rounded-2xl border bg-white [scrollbar-width:none]"
        >
          {images.map((image, position) => (
            <img
              key={image.id}
              src={image.url}
              alt={count > 1 ? `${product.name}, picture ${position + 1} of ${count}` : product.name}
              className="aspect-square w-full shrink-0 snap-center object-cover"
            />
          ))}
        </div>
        {count > 1 && (
          <>
            <SlideButton
              label="Previous picture"
              className="top-1/2 left-3 -translate-y-1/2"
              onClick={() => show(index - 1)}
            >
              <ChevronLeft />
            </SlideButton>
            <SlideButton
              label="Next picture"
              className="top-1/2 right-3 -translate-y-1/2"
              onClick={() => show(index + 1)}
            >
              <ChevronRight />
            </SlideButton>
            <SlideButton
              label={isPlaying ? "Stop the slideshow" : "Play the slideshow"}
              className="right-3 bottom-3"
              onClick={() => setIsPlaying(!isPlaying)}
            >
              {isPlaying ? <Pause /> : <Play />}
            </SlideButton>
          </>
        )}
      </div>
      {count > 1 && (
        <div className="flex flex-wrap gap-2">
          {images.map((image, position) => (
            <button
              key={image.id}
              type="button"
              aria-label={`Show picture ${position + 1} of ${count}`}
              aria-pressed={position === index}
              onClick={() => show(position)}
              className={cn(
                "size-16 cursor-pointer overflow-hidden rounded-md border-2 border-border bg-white outline-none focus-visible:ring-2 focus-visible:ring-ring",
                position === index && "border-primary",
              )}
            >
              <img src={image.thumbnail_url} alt="" className="size-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

interface SlideButtonProps {
  label: string;
  className: string;
  onClick: () => void;
  children: ReactNode;
}

/** A round button on top of the pictures. */
function SlideButton({ label, className, onClick, children }: SlideButtonProps) {
  return (
    <Button
      type="button"
      variant="secondary"
      size="icon"
      aria-label={label}
      onClick={onClick}
      className={cn("absolute rounded-full border bg-background/90 shadow-sm", className)}
    >
      {children}
    </Button>
  );
}
