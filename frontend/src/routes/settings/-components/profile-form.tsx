import { useState } from "react";
import { FormField } from "@/components/form-field";
import { FormStatus } from "@/components/form-status";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { type FormImage, imagesChanged, uploadImages } from "@/lib/images";
import { useForm } from "@/lib/use-form";
import { useUpdateProfile } from "../-queries";
import { profileSchema } from "../-schema";
import type { Profile } from "../-type";
import { PhotoField } from "./photo-field";

export function ProfileForm({ profile }: { profile: Profile }) {
  const update = useUpdateProfile();
  const savedPhoto = profile.photo ? [profile.photo] : [];
  const [photo, setPhoto] = useState<FormImage[]>(savedPhoto);
  const isPhotoChanged = imagesChanged(savedPhoto, photo);
  const form = useForm({
    schema: profileSchema,
    initialValues: { full_name: profile.full_name },
    onSubmit: async (input) => {
      const [photoId = null] = await uploadImages(photo, "profiles", setPhoto);
      await update.mutateAsync({ ...input, ...(isPhotoChanged && { photo_id: photoId }) });
    },
  });
  const isChanged = isPhotoChanged || form.values.full_name.trim() !== profile.full_name;

  return (
    <Card>
      <CardContent>
        <form onSubmit={form.handleSubmit} className="space-y-5" noValidate>
          <PhotoField
            profile={profile}
            photo={photo[0] ?? null}
            onChange={(next) => setPhoto(next ? [next] : [])}
            disabled={form.isSubmitting}
          />
          <FormField {...form.field("full_name")} label="Full name" autoComplete="name" />
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-muted-foreground">Username</dt>
              <dd className="mt-1 font-medium break-words">{profile.username}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Role</dt>
              <dd className="mt-1 font-medium capitalize">{profile.role ?? "No store"}</dd>
            </div>
          </dl>
          <FormStatus
            error={form.formError}
            success={form.isSaved && !isChanged && "Your profile is saved."}
          />
          <Button type="submit" disabled={!isChanged} isBusy={form.isSubmitting}>
            {form.isSubmitting ? "Saving..." : "Save changes"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
