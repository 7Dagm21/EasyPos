import { Button } from "@/components/ui/button";
import { useImagePicker } from "@/components/use-image-picker";
import { displayName, UserAvatar } from "@/components/user-handle";
import { type FormImage, MAX_IMAGE_MB } from "@/lib/images";
import type { Profile } from "../-type";

interface PhotoFieldProps {
  profile: Profile;
  /** The photo as it will be saved. */
  photo: FormImage | null;
  onChange: (photo: FormImage | null) => void;
  /** While the form is being saved. */
  disabled: boolean;
}

/** The person's avatar, large, with buttons to change it. The form uploads it when it is saved. */
export function PhotoField({ profile, photo, onChange, disabled }: PhotoFieldProps) {
  const { picker, error, clearError, choose } = useImagePicker({
    id: "photo",
    room: 1,
    isRound: true,
    onAdd: onChange,
  });
  const hint =
    photo && "file" in photo
      ? "Not saved yet."
      : `Your store's team sees it. JPG, PNG, or WebP, up to ${MAX_IMAGE_MB} MB.`;

  return (
    <div className="flex flex-wrap items-center gap-5">
      <UserAvatar
        user={{ ...profile, photo }}
        className="size-24 [&_[data-slot=avatar-fallback]]:text-3xl"
      />
      <div className="min-w-0 flex-1 basis-56 space-y-2">
        <div>
          <p className="font-medium break-words">{displayName(profile)}</p>
          <p className="text-sm break-words text-muted-foreground">
            {profile.email || profile.username}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            aria-describedby="photo-message"
            disabled={disabled}
            onClick={choose}
          >
            {photo ? "Change photo" : "Upload photo"}
          </Button>
          {photo && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={disabled}
              onClick={() => {
                clearError();
                onChange(null);
              }}
            >
              Remove photo
            </Button>
          )}
        </div>
        {picker}
        <p
          id="photo-message"
          role={error ? "alert" : undefined}
          className={error ? "text-sm text-destructive" : "text-sm text-muted-foreground"}
        >
          {error ?? hint}
        </p>
      </div>
    </div>
  );
}
