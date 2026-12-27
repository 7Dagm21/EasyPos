import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ErrorState } from "@/components/error-state";
import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { EmailCard } from "./-components/email-card";
import { PhoneCard } from "./-components/phone-card";
import { ProfileForm } from "./-components/profile-form";
import { profileQueryOptions } from "./-queries";

export const Route = createFileRoute("/settings/profile")({
  component: ProfilePage,
});

function ProfilePage() {
  const { data: profile, error, refetch } = useQuery(profileQueryOptions());

  return (
    <div className="space-y-6">
      <PageHeader title="Profile" description="Your name and how to reach you." />
      {profile ? (
        <>
          <ProfileForm profile={profile} />
          <EmailCard profile={profile} />
          <PhoneCard profile={profile} />
        </>
      ) : error ? (
        <ErrorState
          title="Couldn't load your profile"
          message={error.message}
          onRetry={() => void refetch()}
        />
      ) : (
        <Skeleton className="h-80 rounded-2xl" />
      )}
    </div>
  );
}
