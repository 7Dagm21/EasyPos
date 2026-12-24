import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ErrorState } from "@/components/error-state";
import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { LoginMethodsCard } from "./-components/login-methods-card";
import { OtpCard } from "./-components/otp-card";
import { PasswordCard } from "./-components/password-card";
import { profileQueryOptions } from "./-queries";

export const Route = createFileRoute("/settings/security")({
  component: SecurityPage,
});

function SecurityPage() {
  const { data: profile, error, refetch } = useQuery(profileQueryOptions());

  return (
    <div className="space-y-6">
      <PageHeader title="Security" description="Your password and how you sign in." />
      {profile ? (
        <>
          <LoginMethodsCard profile={profile} />
          <OtpCard profile={profile} />
        </>
      ) : error ? (
        <ErrorState
          title="Couldn't load your sign-in options"
          message={error.message}
          onRetry={() => void refetch()}
        />
      ) : (
        <Skeleton className="h-80 rounded-xl" />
      )}
      <PasswordCard />
    </div>
  );
}
