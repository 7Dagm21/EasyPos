import { ApiError, apiFetch } from "@/lib/api-client";

/** A picture kept on Cloudinary. Its `id` is what a product or profile saves. */
export interface StoredImage {
  id: number;
  url: string;
  thumbnail_url: string;
}

/** A picture that was only chosen so far. It is shown from the device, and uploaded on save. */
export interface NewImage {
  id: string;
  url: string;
  thumbnail_url: string;
  file: File;
}

export type FormImage = StoredImage | NewImage;

export type ImageFolder = "products" | "profiles";

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const MAX_IMAGE_MB = 2;

/** Why a picture can't be used, or undefined when it can. The server checks again. */
export function imageProblem(file: File): string | undefined {
  if (!IMAGE_TYPES.includes(file.type)) {
    return `${file.name} isn't a JPG, PNG, or WebP picture.`;
  }
  return file.size > MAX_IMAGE_MB * 1024 * 1024
    ? `${file.name} is larger than ${MAX_IMAGE_MB} MB.`
    : undefined;
}

/** Free the address with URL.revokeObjectURL once the picture is no longer shown. */
export function newImage(file: File): NewImage {
  const url = URL.createObjectURL(file);
  return { id: url, url, thumbnail_url: url, file };
}

interface Area {
  x: number;
  y: number;
  size: number;
}

/**
 * The square of the original picture that is inside the frame, in its own pixels. It reaches
 * outside the picture when that is zoomed out. `position` is how far the picture was dragged.
 */
export function cropArea(
  media: { width: number; naturalWidth: number; naturalHeight: number },
  frameSize: number,
  position: { x: number; y: number },
  zoom: number,
): Area {
  const scale = media.naturalWidth / media.width / zoom;
  const size = frameSize * scale;
  return {
    x: (media.naturalWidth - size) / 2 - position.x * scale,
    y: (media.naturalHeight - size) / 2 - position.y * scale,
    size,
  };
}

/** The most pixels the server keeps on each side. */
const MAX_SIDE = 1600;

/** Cut out a square as a JPG, with white where there is no picture. */
export async function cropImage(file: File, url: string, area: Area): Promise<File> {
  const image = new Image();
  image.src = url;
  await image.decode();
  const side = Math.max(1, Math.round(Math.min(area.size, MAX_SIDE)));
  const canvas = document.createElement("canvas");
  canvas.width = side;
  canvas.height = side;
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("This browser can't crop pictures.");
  }
  const scale = side / area.size;
  context.fillStyle = "white";
  context.fillRect(0, 0, side, side);
  context.imageSmoothingQuality = "high";
  context.drawImage(
    image,
    -area.x * scale,
    -area.y * scale,
    image.naturalWidth * scale,
    image.naturalHeight * scale,
  );
  const toJpg = (quality: number) =>
    new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error("The picture is too large."))),
        "image/jpeg",
        quality,
      );
    });
  let blob = await toJpg(0.9);
  if (blob.size > MAX_IMAGE_MB * 1024 * 1024) {
    blob = await toJpg(0.7); // Very detailed pictures can grow past the limit.
  }
  return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
}

async function uploadImage({ file }: NewImage, folder: ImageFolder): Promise<StoredImage> {
  const body = new FormData();
  body.append("file", file);
  body.append("folder", folder);
  try {
    return await apiFetch<StoredImage>("/uploads/", { method: "POST", body });
  } catch (error) {
    const reason = error instanceof ApiError && error.fieldErrors.file;
    throw reason ? new Error(`${file.name}: ${reason}`) : error;
  }
}

/**
 * Upload the new pictures of a form that is being saved, and return the IDs of all of them.
 * `onChange` gets those that made it, so saving again after an error doesn't upload them twice.
 */
export async function uploadImages(
  images: FormImage[],
  folder: ImageFolder,
  onChange: (images: FormImage[]) => void,
): Promise<number[]> {
  const results = await Promise.allSettled(
    images.map(async (image) => ("file" in image ? uploadImage(image, folder) : image)),
  );
  onChange(
    results.map((result, index) => (result.status === "fulfilled" ? result.value : images[index])),
  );
  return results.map((result) => {
    if (result.status === "rejected") {
      throw result.reason;
    }
    return result.value.id;
  });
}

/** Whether other pictures, or another order, were chosen. */
export function imagesChanged(before: FormImage[], after: FormImage[]): boolean {
  return before.map(({ id }) => id).join() !== after.map(({ id }) => id).join();
}
