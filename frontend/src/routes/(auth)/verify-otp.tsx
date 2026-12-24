import { createFileRoute, Link, redirect, useLocation, useNavigate } from "@tanstack/react-router";
import { EmailCodeForm } from "@/components/email-code-form";
import { AUTH_LINK_CLASS, AuthCard } from "./-components/auth-card";
import { redirectSignedIn } from "./-guard";
import { useResendCode, useVerifyAccount } from "./-queries";
import { verifySearchSchema } from "./-schema";

export const Route = createFileRoute("/(auth)/verify-otp")({
  validateSearch: verifySearchSchema,
  beforeLoad: ({ context, search }) => {
    redirectSignedIn({ context });
    if (!search.email) {
      // Signing in leads back here with the right address.
      throw redirect({ to: "/login" });
    }
  },
  component: VerifyPage,
});

function VerifyPage() {
  const { email } = Route.useSearch();
  const sentCode = useLocation({ select: (location) => location.state.sentCode });
  const navigate = useNavigate();
  const verify = useVerifyAccount();
  const resend = useResendCode();

  async function handleSubmit(otp: string) {
    await verify.mutateAsync({ email, otp });
    await navigate({
      to: "/login",
      state: { notice: "Your email is verified. Sign in to open your store." },
      replace: true,
    });
  }

  return (
    <AuthCard
      title="Verify your email"
      description={
        <>
          {sentCode ? "Enter the code we sent to " : "Enter your latest code, or send a new one to "}
          <span className="font-medium break-words text-foreground">{email}</span>.
        </>
      }
      footer={
        <>
          Wrong email?{" "}
          <Link to="/register" className={AUTH_LINK_CLASS}>
            Sign up again
          </Link>{" "}
          with the same username and password.
        </>
      }
    >
      <EmailCodeForm
        submitLabel="Verify email"
        sentCode={sentCode}
        onSubmit={handleSubmit}
        onResend={() => resend.mutateAsync(email)}
      />
    </AuthCard>
  );
}
