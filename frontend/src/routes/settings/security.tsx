import { createFileRoute } from "@tanstack/react-router";
import { type FormEvent, useState } from "react";
import { z } from "zod";
import { FormField } from "@/components/form-field";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FormStatus } from "./-components/form-status";
import { useChangePassword } from "./-queries";
import { passwordSchema } from "./-schema";

export const Route = createFileRoute("/settings/security")({
  component: SecurityPage,
});

const EMPTY = { current_password: "", new_password: "", new_password_confirm: "" };
type Field = keyof typeof EMPTY;

function SecurityPage() {
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<Field, string[]>>>({});
  const [isVisible, setIsVisible] = useState(false);
  const change = useChangePassword();

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const result = passwordSchema.safeParse(values);
    if (!result.success) {
      setErrors(z.flattenError(result.error).fieldErrors);
      return;
    }
    setErrors({});
    change.mutate(result.data, { onSuccess: () => setValues(EMPTY) });
  }

  const fieldProps = (field: Field) => ({
    id: field,
    type: isVisible ? "text" : "password",
    value: values[field],
    error: errors[field]?.[0],
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
      setValues((current) => ({ ...current, [field]: event.target.value }));
      setErrors((current) => ({ ...current, [field]: undefined }));
      change.reset();
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader title="Security" description="Change the password you sign in with." />
      <Card>
        <CardHeader>
          <CardTitle>Change password</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            <FormField
              {...fieldProps("current_password")}
              label="Current password"
              autoComplete="current-password"
            />
            <FormField
              {...fieldProps("new_password")}
              label="New password"
              hint="At least 8 characters. Avoid common passwords and numbers only."
              autoComplete="new-password"
            />
            <FormField
              {...fieldProps("new_password_confirm")}
              label="Confirm new password"
              autoComplete="new-password"
            />
            <label className="flex w-fit items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={isVisible}
                onChange={(event) => setIsVisible(event.target.checked)}
                className="size-4 accent-primary"
              />
              Show passwords
            </label>
            <FormStatus
              error={change.error?.message}
              success={
                change.isSuccess && "Password changed. Use the new one the next time you sign in."
              }
            />
            <Button type="submit" disabled={change.isPending}>
              {change.isPending ? "Changing..." : "Change password"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
