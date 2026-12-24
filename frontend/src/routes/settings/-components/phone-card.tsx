import { useState } from "react";
import { FormField } from "@/components/form-field";
import { FormStatus } from "@/components/form-status";
import { PasswordField } from "@/components/password-field";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useForm } from "@/lib/use-form";
import { useUpdatePhone } from "../-queries";
import { phoneSchema } from "../-schema";
import type { Profile } from "../-type";

export function PhoneCard({ profile }: { profile: Profile }) {
  const [isEditing, setIsEditing] = useState(false);
  const { phone } = profile;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Phone number</CardTitle>
        <CardDescription>
          {phone ?? "Add a number to sign in with it or to turn on sign-in codes."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isEditing ? (
          <PhoneForm profile={profile} onClose={() => setIsEditing(false)} />
        ) : (
          <Button variant="outline" onClick={() => setIsEditing(true)}>
            {phone ? "Change phone number" : "Add phone number"}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

function PhoneForm({ profile, onClose }: { profile: Profile; onClose: () => void }) {
  const update = useUpdatePhone();
  const form = useForm({
    schema: phoneSchema,
    initialValues: { phone: profile.phone ?? "", current_password: "" },
    onSubmit: async (input) => {
      await update.mutateAsync(input);
      onClose();
    },
  });

  return (
    <form onSubmit={form.handleSubmit} className="space-y-4" noValidate>
      <FormField
        {...form.field("phone")}
        type="tel"
        label="Phone number"
        placeholder="0911223344"
        hint={
          profile.otp_enabled
            ? "Changing it turns off sign-in codes until you confirm the new number."
            : profile.phone && "Leave it empty to remove your number."
        }
        autoComplete="tel"
        autoFocus
      />
      <PasswordField
        {...form.field("current_password")}
        label="Current password"
        autoComplete="current-password"
      />
      <FormStatus error={form.formError} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={form.isSubmitting}>
          {form.isSubmitting ? "Saving..." : "Save phone number"}
        </Button>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
