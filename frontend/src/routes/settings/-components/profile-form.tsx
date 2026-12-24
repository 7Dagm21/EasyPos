import { FormField } from "@/components/form-field";
import { FormStatus } from "@/components/form-status";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { UserHandle } from "@/components/user-handle";
import { useForm } from "@/lib/use-form";
import { useUpdateProfile } from "../-queries";
import { profileSchema } from "../-schema";
import type { Profile } from "../-type";

export function ProfileForm({ profile }: { profile: Profile }) {
  const update = useUpdateProfile();
  const form = useForm({
    schema: profileSchema,
    initialValues: { full_name: profile.full_name },
    onSubmit: (input) => update.mutateAsync(input),
  });
  const isChanged = form.values.full_name.trim() !== profile.full_name;

  return (
    <Card>
      <CardContent className="space-y-6">
        <UserHandle user={profile} size="lg" />
        <form onSubmit={form.handleSubmit} className="space-y-5" noValidate>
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
            success={form.isSaved && "Your profile is saved."}
          />
          <Button type="submit" disabled={!isChanged || form.isSubmitting}>
            {form.isSubmitting ? "Saving..." : "Save changes"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
