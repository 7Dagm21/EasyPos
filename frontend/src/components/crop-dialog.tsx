import { useEffect, useState } from "react";
import Cropper, { type MediaSize, type Point, type Size } from "react-easy-crop";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cropArea, cropImage } from "@/lib/images";

const MAX_ZOOM = 4;

interface CropDialogProps {
  file: File;
  title: string;
  /** Show the circle an avatar is seen in. The saved picture is still square. */
  isRound?: boolean;
  onCrop: (file: File) => void;
  onCancel: () => void;
  /** The file isn't a picture after all. */
  onUnreadable: () => void;
}

/** Choose the square part of a picture to keep, by dragging and zooming. */
export function CropDialog({
  file,
  title,
  isRound = false,
  onCrop,
  onCancel,
  onUnreadable,
}: CropDialogProps) {
  const [url, setUrl] = useState<string>();
  const [position, setPosition] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [media, setMedia] = useState<MediaSize>();
  const [frame, setFrame] = useState<Size>();
  const [isCropping, setIsCropping] = useState(false);

  useEffect(() => {
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);

  // At 1 the picture fills the square. Zoomed out fully, all of it is inside.
  const minZoom = media
    ? Math.min(media.width, media.height) / Math.max(media.width, media.height)
    : 1;

  async function handleCrop() {
    if (!url || !media || !frame) {
      return;
    }
    setIsCropping(true);
    try {
      onCrop(await cropImage(file, url, cropArea(media, frame.width, position, zoom)));
    } catch {
      onUnreadable();
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onCancel()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            Drag to move the picture. Zoom out to keep all of it.
          </DialogDescription>
        </DialogHeader>
        <div className="relative aspect-square w-full overflow-hidden rounded-lg border">
          {url && (
            <Cropper
              image={url}
              aspect={1}
              objectFit="cover"
              cropShape={isRound ? "round" : "rect"}
              showGrid={false}
              crop={position}
              onCropChange={setPosition}
              zoom={zoom}
              minZoom={minZoom}
              maxZoom={MAX_ZOOM}
              onZoomChange={setZoom}
              keyboardStep={8}
              onMediaLoaded={setMedia}
              setCropSize={setFrame}
              // White, like the space around a picture that is zoomed out.
              style={{ containerStyle: { background: "white" } }}
              mediaProps={{ onError: onUnreadable }}
            />
          )}
        </div>
        <label className="flex items-center gap-3 text-sm font-medium">
          Zoom
          <input
            type="range"
            min={minZoom}
            max={MAX_ZOOM}
            step={0.01}
            value={zoom}
            onChange={(event) => setZoom(Number(event.target.value))}
            className="h-6 w-full cursor-pointer accent-primary"
          />
        </label>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button
            type="button"
            disabled={!media || !frame}
            isBusy={isCropping}
            onClick={() => void handleCrop()}
          >
            Use picture
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
