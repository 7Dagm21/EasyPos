import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ErrorState } from "@/components/error-state";
import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { OtpCard } from "./-components/otp-card";
import { PasswordCard } from "./-components/password-card";
import { profileQueryOptions } from "./-queries";

export const Route = createFileRoute("/settings/security")({
  component: SecurityPage,
});

function SecurityPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Security" description="Your password and sign-in codes." />
      <SignInCodes />
      <PasswordCard />
    </div>
  );
}

function SignInCodes() {
  const { data: profile, error, refetch } = useQuery(profileQueryOptions());
  if (profile) {
    return <OtpCard profile={profile} />;
  }
  if (error) {
    return (
      <ErrorState
        title="Couldn't load your sign-in options"
        message={error.message}
        onRetry={() => void refetch()}
      />
    );
  }
  return <Skeleton className="h-40 rounded-2xl" />;
}
