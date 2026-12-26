import { type ChangeEvent, useEffect, useRef, useState } from "react";
import { CropDialog } from "@/components/crop-dialog";
import { IMAGE_TYPES, imageProblem, type NewImage, newImage } from "@/lib/images";

interface ImagePickerOptions {
  id: string;
  /** How many more pictures can be added. */
  room: number;
  /** For an avatar. */
  isRound?: boolean;
  /** Called for each picture once it is cropped. Nothing is uploaded yet. */
  onAdd: (image: NewImage) => void;
}

/** Choose pictures from the device and crop them one by one. Render `picker` in the form. */
export function useImagePicker({ id, room, isRound, onAdd }: ImagePickerOptions) {
  const input = useRef<HTMLInputElement>(null);
  const previewUrls = useRef<string[]>([]);
  const [error, setError] = useState<string>();
  /** The chosen files, and which one is being cropped. */
  const [cropping, setCropping] = useState<{ files: File[]; index: number }>();
  const file = cropping?.files[cropping.index];

  useEffect(() => () => previewUrls.current.forEach((url) => URL.revokeObjectURL(url)), []);

  function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = ""; // So the same file can be chosen again after removing it.
    const problem =
      files.length > room
        ? `You can add ${room} more.`
        : files.map(imageProblem).find((message) => message !== undefined);
    setError(problem);
    if (!problem && files.length > 0) {
      setCropping({ files, index: 0 });
    }
  }

  function showNext() {
    setCropping((current) => {
      const index = (current?.index ?? 0) + 1;
      return current && index < current.files.length ? { ...current, index } : undefined;
    });
  }

  const picker = (
    <>
      <input
        ref={input}
        id={id}
        type="file"
        accept={IMAGE_TYPES.join()}
        multiple={room > 1}
        hidden
        onChange={handleFiles}
      />
      {cropping && file && (
        <CropDialog
          key={cropping.index}
          file={file}
          title={
            cropping.files.length > 1
              ? `Crop picture ${cropping.index + 1} of ${cropping.files.length}`
              : "Crop picture"
          }
          isRound={isRound}
          onCrop={(cropped) => {
            const image = newImage(cropped);
            previewUrls.current.push(image.url);
            onAdd(image);
            showNext();
          }}
          onCancel={() => setCropping(undefined)}
          onUnreadable={() => {
            setError(`${file.name} can't be opened as a picture.`);
            showNext();
          }}
        />
      )}
    </>
  );

  return { picker, error, clearError: () => setError(undefined), choose: () => input.current?.click() };
}
