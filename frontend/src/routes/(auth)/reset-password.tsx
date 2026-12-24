import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { FormStatus } from "@/components/form-status";
import { PasswordField } from "@/components/password-field";
import { Button } from "@/components/ui/button";
import { NEW_PASSWORD_HINT } from "@/lib/account-fields";
import { useForm } from "@/lib/use-form";
import { AUTH_LINK_CLASS, AuthCard } from "./-components/auth-card";
import { useResetPassword } from "./-queries";
import { resetPasswordSchema, resetSearchSchema } from "./-schema";

/** Opened from the email, so it also works while someone is signed in. */
export const Route = createFileRoute("/(auth)/reset-password")({
  validateSearch: resetSearchSchema,
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const { uid, token } = Route.useSearch();
  const navigate = useNavigate();
  const resetPassword = useResetPassword();
  const form = useForm({
    schema: resetPasswordSchema,
    initialValues: { new_password: "", new_password_confirm: "" },
    onSubmit: async (input) => {
      await resetPassword.mutateAsync({ ...input, uid, token });
      await navigate({
        to: "/login",
        state: { notice: "Your password is changed. Sign in with the new one." },
        replace: true,
      });
    },
  });
  const newLink = (
    <Link to="/forgot-password" className={AUTH_LINK_CLASS}>
      Request a new link
    </Link>
  );

  if (!uid || !token) {
    return (
      <AuthCard title="This link is incomplete" footer={newLink}>
        <p className="text-sm">Open the full link from the email, or request a new one.</p>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Choose a new password"
      description="This signs you out on every device."
      footer={newLink}
    >
      <form onSubmit={form.handleSubmit} className="space-y-4" noValidate>
        <PasswordField
          {...form.field("new_password")}
          label="New password"
          hint={NEW_PASSWORD_HINT}
          autoComplete="new-password"
          autoFocus
        />
        <PasswordField
          {...form.field("new_password_confirm")}
          label="Confirm new password"
          autoComplete="new-password"
        />
        <FormStatus error={form.formError} />
        <Button type="submit" className="w-full" disabled={form.isSubmitting}>
          {form.isSubmitting ? "Saving..." : "Change password"}
        </Button>
      </form>
    </AuthCard>
  );
}
