import { type FormEvent, useState } from "react";
import { z } from "zod";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { UserHandle } from "@/components/user-handle";
import { useUpdateProfile } from "../-queries";
import { profileSchema, profileWithoutEmailSchema } from "../-schema";
import type { Profile } from "../-type";
import { FormStatus } from "./form-status";

export function ProfileForm({ profile }: { profile: Profile }) {
  const [values, setValues] = useState({ full_name: profile.full_name, email: profile.email });
  const [errors, setErrors] = useState<{ full_name?: string[]; email?: string[] }>({});
  const update = useUpdateProfile();

  const isChanged =
    values.full_name.trim() !== profile.full_name ||
    values.email.trim().toLowerCase() !== profile.email.toLowerCase();

  function change(field: keyof typeof values, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
    update.reset();
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const schema = profile.email ? profileSchema : profileWithoutEmailSchema;
    const result = schema.safeParse(values);
    if (!result.success) {
      setErrors(z.flattenError(result.error).fieldErrors);
      return;
    }
    setErrors({});
    const { full_name, email } = result.data;
    // Send the email only when it changed: the server rejects a blank one.
    update.mutate(
      email === profile.email.toLowerCase() ? { full_name } : { full_name, email },
      { onSuccess: (saved) => setValues({ full_name: saved.full_name, email: saved.email }) },
    );
  }

  return (
    <Card>
      <CardContent className="space-y-6">
        <UserHandle user={profile} size="lg" />
        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          <FormField
            id="full_name"
            label="Full name"
            value={values.full_name}
            onChange={(event) => change("full_name", event.target.value)}
            error={errors.full_name?.[0]}
            autoComplete="name"
          />
          <FormField
            id="email"
            type="email"
            label="Email"
            hint="If you change it, we'll send a code to the new address."
            value={values.email}
            onChange={(event) => change("email", event.target.value)}
            error={errors.email?.[0]}
            autoComplete="email"
          />
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-muted-foreground">Username</dt>
              <dd className="mt-1 font-medium break-words">{profile.username}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Role</dt>
              <dd className="mt-1 font-medium capitalize">{profile.role}</dd>
            </div>
          </dl>
          <FormStatus
            error={update.error?.message}
            success={update.isSuccess && "Your profile is saved."}
          />
          <Button type="submit" disabled={!isChanged || update.isPending}>
            {update.isPending ? "Saving..." : "Save changes"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
