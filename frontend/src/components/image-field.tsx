import { ImagePlus, X } from "lucide-react";
import { type ChangeEvent, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api-client";
import {
  IMAGE_TYPES,
  type ImageFolder,
  imageProblem,
  type StoredImage,
  uploadImage,
} from "@/lib/images";

interface ImageFieldProps {
  id: string;
  label: string;
  hint: string;
  folder: ImageFolder;
  /** The most pictures that can be added. */
  max?: number;
  images: StoredImage[];
  onChange: (images: StoredImage[]) => void;
  /** Block saving until this is false, or the new pictures are left out. */
  onUploadingChange: (isUploading: boolean) => void;
}

/** Uploads pictures as soon as they are chosen, and shows them with a button to remove each. */
export function ImageField({
  id,
  label,
  hint,
  folder,
  max = 1,
  images,
  onChange,
  onUploadingChange,
}: ImageFieldProps) {
  const input = useRef<HTMLInputElement>(null);
  const [uploadCount, setUploadCount] = useState(0);
  const [error, setError] = useState<string>();
  const isUploading = uploadCount > 0;
  const room = max - images.length;

  async function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    const chosen = Array.from(event.target.files ?? []);
    event.target.value = ""; // So the same file can be chosen again after an error.
    if (chosen.length === 0) {
      return;
    }
    const problem =
      chosen.length > room
        ? `You can add ${room} more.`
        : chosen.map(imageProblem).find((message) => message !== undefined);
    setError(problem);
    if (problem) {
      return;
    }

    setUploadCount(chosen.length);
    onUploadingChange(true);
    const results = await Promise.allSettled(chosen.map((file) => uploadImage(file, folder)));
    const uploaded = results.flatMap((result) =>
      result.status === "fulfilled" ? [result.value] : [],
    );
    const failed = results.find((result) => result.status === "rejected");
    if (uploaded.length > 0) {
      onChange([...images, ...uploaded]);
    }
    if (failed) {
      const { reason } = failed as PromiseRejectedResult;
      setError(
        (reason instanceof ApiError && reason.fieldErrors.file) ||
          (reason instanceof Error ? reason.message : "The image couldn't be uploaded."),
      );
    }
    setUploadCount(0);
    onUploadingChange(false);
  }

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
              className="size-24 rounded-lg border bg-muted object-cover"
            />
            <Button
              type="button"
              variant="secondary"
              size="icon"
              className="absolute -top-2 -right-2 size-7 rounded-full border"
              aria-label={max > 1 ? `Remove picture ${index + 1}` : `Remove ${label.toLowerCase()}`}
              disabled={isUploading}
              onClick={() => {
                setError(undefined);
                onChange(images.filter(({ id: imageId }) => imageId !== image.id));
              }}
            >
              <X />
            </Button>
          </div>
        ))}
        {Array.from({ length: uploadCount }, (_, index) => (
          <Skeleton key={index} className="size-24 rounded-lg" />
        ))}
        {room > 0 && !isUploading && (
          <Button
            type="button"
            variant="outline"
            className="size-24 flex-col border-dashed whitespace-normal"
            aria-describedby={`${id}-message`}
            onClick={() => input.current?.click()}
          >
            <ImagePlus />
            {max > 1 ? "Add pictures" : "Add picture"}
          </Button>
        )}
      </div>
      <input
        ref={input}
        id={id}
        type="file"
        accept={IMAGE_TYPES.join()}
        multiple={max > 1}
        hidden
        onChange={(event) => void handleFiles(event)}
      />
      <p
        id={`${id}-message`}
        role={error ? "alert" : undefined}
        className={error ? "text-sm text-destructive" : "text-sm text-muted-foreground"}
      >
        {isUploading ? "Uploading..." : (error ?? hint)}
      </p>
    </div>
  );
}
