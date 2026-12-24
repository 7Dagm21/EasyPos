import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { FormField } from "@/components/form-field";
import { FormStatus } from "@/components/form-status";
import { PasswordField } from "@/components/password-field";
import { Button } from "@/components/ui/button";
import { NEW_PASSWORD_HINT } from "@/lib/account-fields";
import { useForm } from "@/lib/use-form";
import { AUTH_LINK_CLASS, AuthCard } from "./-components/auth-card";
import { redirectSignedIn } from "./-guard";
import { useRegister } from "./-queries";
import { registerSchema } from "./-schema";

export const Route = createFileRoute("/(auth)/register")({
  beforeLoad: redirectSignedIn,
  component: RegisterPage,
});

function RegisterPage() {
  const navigate = useNavigate();
  const register = useRegister();
  const form = useForm({
    schema: registerSchema,
    initialValues: { full_name: "", username: "", email: "", password: "", password_confirm: "" },
    onSubmit: async (input) => {
      const { email, email_sent, dev_otp } = await register.mutateAsync(input);
      await navigate({
        to: "/verify-otp",
        search: { email },
        state: { sentCode: email_sent ? { dev_otp } : undefined },
      });
    },
  });

  return (
    <AuthCard
      title="Create your store account"
      description="You'll be the owner. Add your staff later from Account Settings."
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login" className={AUTH_LINK_CLASS}>
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={form.handleSubmit} className="space-y-4" noValidate>
        <FormField {...form.field("full_name")} label="Full name" autoComplete="name" autoFocus />
        <FormField
          {...form.field("username")}
          label="Username"
          autoComplete="username"
          autoCapitalize="none"
        />
        <FormField
          {...form.field("email")}
          type="email"
          label="Email"
          hint="We'll send a code to confirm it."
          autoComplete="email"
        />
        <PasswordField
          {...form.field("password")}
          label="Password"
          hint={NEW_PASSWORD_HINT}
          autoComplete="new-password"
        />
        <PasswordField
          {...form.field("password_confirm")}
          label="Confirm password"
          autoComplete="new-password"
        />
        <FormStatus error={form.formError} />
        <Button type="submit" className="w-full" disabled={form.isSubmitting}>
          {form.isSubmitting ? "Creating account..." : "Create account"}
        </Button>
      </form>
    </AuthCard>
  );
}
