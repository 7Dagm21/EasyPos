import { apiFetch } from "@/lib/api-client";

/** A picture kept on Cloudinary. Its `id` is what a product or profile saves. */
export interface StoredImage {
  id: number;
  url: string;
  thumbnail_url: string;
}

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

export function uploadImage(file: File, folder: ImageFolder): Promise<StoredImage> {
  const body = new FormData();
  body.append("file", file);
  body.append("folder", folder);
  return apiFetch<StoredImage>("/uploads/", { method: "POST", body });
}

/** Whether other pictures, or another order, were chosen. */
export function imagesChanged(before: StoredImage[], after: StoredImage[]): boolean {
  return before.map(({ id }) => id).join() !== after.map(({ id }) => id).join();
}
