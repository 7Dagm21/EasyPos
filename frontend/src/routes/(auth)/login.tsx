import { createFileRoute, Link, redirect, useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@/auth/AuthContext";
import { FormField } from "@/components/form-field";
import { FormStatus } from "@/components/form-status";
import { PasswordField } from "@/components/password-field";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api-client";
import { useForm } from "@/lib/use-form";
import { AUTH_LINK_CLASS, AuthCard } from "./-components/auth-card";
import { useLogin } from "./-queries";
import { loginSchema, loginSearchSchema } from "./-schema";

export const Route = createFileRoute("/(auth)/login")({
  validateSearch: loginSearchSchema,
  beforeLoad: ({ context, search }) => {
    if (context.auth.isAuthenticated) {
      // `href`, not `to`: the saved location can include a query string.
      throw redirect({ href: search.redirect });
    }
  },
  component: LoginPage,
});

/** The address to verify, when that is why the server refused the sign-in. */
function unverifiedEmail(error: unknown): string | undefined {
  const data = error instanceof ApiError ? (error.data as Record<string, unknown> | null) : null;
  return data?.code === "email_not_verified" ? String(data.email) : undefined;
}

function LoginPage() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const { redirect: redirectTarget } = Route.useSearch();
  const notice = useLocation({ select: (location) => location.state.notice });
  const login = useLogin();
  const form = useForm({
    schema: loginSchema,
    initialValues: { username: "", password: "" },
    onSubmit: async (credentials) => {
      try {
        await login.mutateAsync(credentials);
      } catch (error) {
        const email = unverifiedEmail(error);
        if (!email) {
          throw error;
        }
        await navigate({ to: "/verify-otp", search: { email } });
      }
    },
  });

  useEffect(() => {
    if (isAuthenticated) {
      void navigate({ href: redirectTarget });
    }
  }, [isAuthenticated, navigate, redirectTarget]);

  return (
    <AuthCard
      title="Sign in"
      footer={
        <>
          New to EasyPOS?{" "}
          <Link to="/register" className={AUTH_LINK_CLASS}>
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={form.handleSubmit} className="space-y-4" noValidate>
        <FormStatus success={notice} />
        <FormField
          {...form.field("username")}
          label="Username or email"
          autoComplete="username"
          autoCapitalize="none"
          autoFocus
        />
        <PasswordField
          {...form.field("password")}
          label="Password"
          autoComplete="current-password"
        />
        <FormStatus error={form.formError} />
        <Button type="submit" className="w-full" disabled={form.isSubmitting}>
          {form.isSubmitting ? "Signing in..." : "Sign in"}
        </Button>
        <p className="text-center text-sm">
          <Link to="/forgot-password" className={AUTH_LINK_CLASS}>
            Forgot your password?
          </Link>
        </p>
      </form>
    </AuthCard>
  );
}
