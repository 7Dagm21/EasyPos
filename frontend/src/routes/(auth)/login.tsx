import { createFileRoute, Link, redirect, useLocation, useNavigate } from "@tanstack/react-router";
import { type ComponentProps, useEffect, useState } from "react";
import { useAuth } from "@/auth/AuthContext";
import { CodeForm } from "@/components/code-form";
import { FilterChips } from "@/components/filter-chips";
import { FormField } from "@/components/form-field";
import { FormStatus } from "@/components/form-status";
import { PasswordField } from "@/components/password-field";
import { Button } from "@/components/ui/button";
import { useForm } from "@/lib/use-form";
import { AUTH_LINK_CLASS, AuthCard } from "./-components/auth-card";
import { useLogin, useLoginWithCode, useResendLoginCode } from "./-queries";
import { loginSchemas, loginSearchSchema } from "./-schema";
import type { LoginChallenge, LoginMethod } from "./-type";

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

const METHODS = [
  { value: "username", label: "Username" },
  { value: "email", label: "Email" },
  { value: "phone", label: "Phone" },
] as const;

const FIELDS: Record<LoginMethod, ComponentProps<"input"> & { label: string }> = {
  username: { label: "Username", autoComplete: "username", autoCapitalize: "none" },
  email: { label: "Email", type: "email", autoComplete: "email" },
  phone: { label: "Phone number", type: "tel", autoComplete: "tel", placeholder: "0911223344" },
};

function LoginPage() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const { redirect: redirectTarget } = Route.useSearch();
  const [challenge, setChallenge] = useState<LoginChallenge>();

  useEffect(() => {
    if (isAuthenticated) {
      void navigate({ href: redirectTarget });
    }
  }, [isAuthenticated, navigate, redirectTarget]);

  return challenge ? (
    <CodeStep challenge={challenge} onRestart={() => setChallenge(undefined)} />
  ) : (
    <PasswordStep onChallenge={setChallenge} />
  );
}

function PasswordStep({ onChallenge }: { onChallenge: (challenge: LoginChallenge) => void }) {
  const notice = useLocation({ select: (location) => location.state.notice });
  const [method, setMethod] = useState<LoginMethod>("username");
  const login = useLogin();
  const form = useForm({
    schema: loginSchemas[method],
    initialValues: { username: "", password: "" },
    onSubmit: async (credentials) => {
      const result = await login.mutateAsync(credentials);
      if ("challenge" in result) {
        onChallenge(result);
      }
    },
  });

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
        <FilterChips
          label="Sign in with"
          options={METHODS}
          value={method}
          onChange={(value) => {
            setMethod(value);
            form.setValue("username", "");
          }}
        />
        {/* A new key per method, so the browser offers the right saved values. */}
        <FormField key={method} {...form.field("username")} {...FIELDS[method]} autoFocus />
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

interface CodeStepProps {
  challenge: LoginChallenge;
  onRestart: () => void;
}

function CodeStep({ challenge: { challenge, phone_ending, dev_otp }, onRestart }: CodeStepProps) {
  const signIn = useLoginWithCode();
  const resend = useResendLoginCode();

  return (
    <AuthCard
      title="Enter your code"
      description={`We sent a text message to your phone number ending in ${phone_ending}.`}
      footer="Lost your phone? Ask your store's owner or manager to update your number."
    >
      <CodeForm
        submitLabel="Sign in"
        sentCode={{ dev_otp }}
        onSubmit={(otp) => signIn.mutateAsync({ challenge, otp })}
        onResend={() => resend.mutateAsync(challenge)}
      >
        <Button type="button" variant="ghost" onClick={onRestart}>
          Back
        </Button>
      </CodeForm>
    </AuthCard>
  );
}
