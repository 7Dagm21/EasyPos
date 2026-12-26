import { ImagePlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useImagePicker } from "@/components/use-image-picker";
import type { FormImage } from "@/lib/images";

interface ImageFieldProps {
  id: string;
  label: string;
  hint: string;
  /** The most pictures that can be added. */
  max?: number;
  images: FormImage[];
  onChange: (images: FormImage[]) => void;
  /** While the form is being saved. */
  disabled: boolean;
}

/** Crops and previews pictures as they are chosen. The form uploads them when it is saved. */
export function ImageField({
  id,
  label,
  hint,
  max = 1,
  images,
  onChange,
  disabled,
}: ImageFieldProps) {
  const room = max - images.length;
  const { picker, error, clearError, choose } = useImagePicker({
    id,
    room,
    onAdd: (image) => onChange([...images, image]),
  });

  return (
    <div role="group" aria-labelledby={`${id}-label`} className="space-y-1.5">
      <p id={`${id}-label`} className="text-sm font-medium">
        {label}
      </p>
      <div className="flex flex-wrap gap-3">
        {images.map((image, index) => (
          <div key={image.id} className="relative">
            <img
              src={image.thumbnail_url}
              alt={max > 1 ? `${label} ${index + 1}` : label}
              className="size-32 rounded-lg border bg-white object-contain"
            />
            {"file" in image && (
              <span className="absolute bottom-1.5 left-1.5 rounded bg-background/90 px-1.5 py-0.5 text-xs font-medium">
                Not saved yet
              </span>
            )}
            <Button
              type="button"
              variant="secondary"
              size="icon"
              className="absolute -top-2 -right-2 size-7 rounded-full border"
              aria-label={max > 1 ? `Remove picture ${index + 1}` : `Remove ${label.toLowerCase()}`}
              disabled={disabled}
              onClick={() => {
                clearError();
                onChange(images.filter(({ id: imageId }) => imageId !== image.id));
              }}
            >
              <X />
            </Button>
          </div>
        ))}
        {room > 0 && (
          <Button
            type="button"
            variant="outline"
            className="size-32 flex-col border-dashed whitespace-normal"
            aria-describedby={`${id}-message`}
            disabled={disabled}
            onClick={choose}
          >
            <ImagePlus />
            {max > 1 ? "Upload pictures" : "Upload picture"}
          </Button>
        )}
      </div>
      {picker}
      <p
        id={`${id}-message`}
        role={error ? "alert" : undefined}
        className={error ? "text-sm text-destructive" : "text-sm text-muted-foreground"}
      >
        {error ?? hint}
      </p>
    </div>
  );
}
