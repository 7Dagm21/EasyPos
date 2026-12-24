import { createFileRoute, Link } from "@tanstack/react-router";
import { FormField } from "@/components/form-field";
import { FormStatus } from "@/components/form-status";
import { Button } from "@/components/ui/button";
import { useForm } from "@/lib/use-form";
import { AUTH_LINK_CLASS, AuthCard } from "./-components/auth-card";
import { redirectSignedIn } from "./-guard";
import { useForgotPassword } from "./-queries";
import { forgotPasswordSchema } from "./-schema";

export const Route = createFileRoute("/(auth)/forgot-password")({
  beforeLoad: redirectSignedIn,
  component: ForgotPasswordPage,
});

function ForgotPasswordPage() {
  const forgot = useForgotPassword();
  const form = useForm({
    schema: forgotPasswordSchema,
    initialValues: { email: "" },
    onSubmit: (input) => forgot.mutateAsync(input),
  });
  const backToSignIn = (
    <Link to="/login" className={AUTH_LINK_CLASS}>
      Back to sign in
    </Link>
  );

  if (form.isSaved) {
    return (
      <AuthCard title="Check your email" footer={backToSignIn}>
        <p role="status" className="text-sm">
          If <span className="font-medium break-words">{form.values.email.trim()}</span> has an
          account, a link to choose a new password is on its way.
        </p>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Reset your password"
      description="Enter your email and we'll send you a link."
      footer={backToSignIn}
    >
      <form onSubmit={form.handleSubmit} className="space-y-4" noValidate>
        <FormField
          {...form.field("email")}
          type="email"
          label="Email"
          autoComplete="email"
          autoFocus
        />
        <FormStatus error={form.formError} />
        <Button type="submit" className="w-full" disabled={form.isSubmitting}>
          {form.isSubmitting ? "Sending..." : "Send link"}
        </Button>
      </form>
    </AuthCard>
  );
}
