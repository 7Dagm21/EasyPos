import { createFileRoute } from "@tanstack/react-router";
import { FormStatus } from "@/components/form-status";
import { PageHeader } from "@/components/page-header";
import { PasswordField } from "@/components/password-field";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { NEW_PASSWORD_HINT } from "@/lib/account-fields";
import { useForm } from "@/lib/use-form";
import { useChangePassword } from "./-queries";
import { passwordSchema } from "./-schema";

export const Route = createFileRoute("/settings/security")({
  component: SecurityPage,
});

function SecurityPage() {
  const change = useChangePassword();
  const form = useForm({
    schema: passwordSchema,
    initialValues: { current_password: "", new_password: "", new_password_confirm: "" },
    onSubmit: async (input) => {
      await change.mutateAsync(input);
      form.reset();
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader title="Security" description="The password you sign in with." />
      <Card>
        <CardHeader>
          <CardTitle>Change password</CardTitle>
          <CardDescription>
            You stay signed in here. Every other device is signed out.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={form.handleSubmit} className="space-y-5" noValidate>
            <PasswordField
              {...form.field("current_password")}
              label="Current password"
              autoComplete="current-password"
            />
            <PasswordField
              {...form.field("new_password")}
              label="New password"
              hint={NEW_PASSWORD_HINT}
              autoComplete="new-password"
            />
            <PasswordField
              {...form.field("new_password_confirm")}
              label="Confirm new password"
              autoComplete="new-password"
            />
            <FormStatus
              error={form.formError}
              success={form.isSaved && "Password changed. Other devices are signed out."}
            />
            <Button type="submit" disabled={form.isSubmitting}>
              {form.isSubmitting ? "Changing..." : "Change password"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
