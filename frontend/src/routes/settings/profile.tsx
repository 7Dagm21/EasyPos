import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ErrorState } from "@/components/error-state";
import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { ProfileForm } from "./-components/profile-form";
import { VerifyEmailCard } from "./-components/verify-email-card";
import { profileQueryOptions } from "./-queries";

export const Route = createFileRoute("/settings/profile")({
  component: ProfilePage,
});

function ProfilePage() {
  const { data: profile, error, refetch } = useQuery(profileQueryOptions());

  return (
    <div className="space-y-6">
      <PageHeader title="Profile" description="Your name and contact email." />
      {profile ? (
        <>
          {profile.email && !profile.is_email_verified && (
            <VerifyEmailCard key={profile.email} email={profile.email} />
          )}
          <ProfileForm profile={profile} />
        </>
      ) : error ? (
        <ErrorState
          title="Couldn't load your profile"
          message={error.message}
          onRetry={() => void refetch()}
        />
      ) : (
        <Skeleton className="h-80 rounded-xl" />
      )}
    </div>
  );
}
