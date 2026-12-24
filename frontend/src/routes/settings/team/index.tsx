import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { UserPlus, UsersRound } from "lucide-react";
import { useState } from "react";
import { useAuth } from "@/auth/AuthContext";
import { EmptyState } from "@/components/empty-state";
import { ErrorState } from "@/components/error-state";
import { FilterChips } from "@/components/filter-chips";
import { FormStatus } from "@/components/form-status";
import { PageHeader } from "@/components/page-header";
import { Pagination } from "@/components/pagination";
import { SearchInput } from "@/components/search-input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AddMemberDialog } from "../-components/add-member-dialog";
import { type MemberAction, MemberDialogs } from "../-components/member-dialogs";
import { MemberList } from "../-components/member-list";
import { membersQueryOptions } from "../-queries";
import { ROLE_LABELS } from "../-roles";
import type { Member, MemberRole } from "../-type";

export const Route = createFileRoute("/settings/team/")({
  component: TeamPage,
});

const PAGE_SIZE = 10;

function TeamPage() {
  const { user } = useAuth();
  const isOwner = user?.role === "owner";
  const [isAdding, setIsAdding] = useState(false);
  const [action, setAction] = useState<MemberAction | null>(null);
  const [notice, setNotice] = useState<string>();
  const { data: members, error, refetch } = useQuery(membersQueryOptions());

  return (
    <div className="space-y-6">
      <PageHeader
        title="Team"
        description={
          isOwner
            ? "Everyone who can sign in to your store."
            : "Everyone in your store. You can manage cashiers."
        }
      >
        <Button onClick={() => setIsAdding(true)}>
          <UserPlus />
          {isOwner ? "Add member" : "Add cashier"}
        </Button>
      </PageHeader>
      <FormStatus success={notice} />
      {members ? (
        <TeamMembers members={members} onAction={setAction} />
      ) : error ? (
        <ErrorState
          title="Couldn't load your team"
          message={error.message}
          onRetry={() => void refetch()}
        />
      ) : (
        <Skeleton className="h-60 rounded-xl" />
      )}

      {isAdding && (
        <AddMemberDialog
          canChooseRole={isOwner}
          onClose={() => setIsAdding(false)}
          onAdded={(member) =>
            setNotice(
              `${member.full_name} was added as a ${ROLE_LABELS[member.role].toLowerCase()}. They can sign in now.`,
            )
          }
        />
      )}
      <MemberDialogs
        action={action}
        onClose={() => setAction(null)}
        onDone={(done) => setNotice(describeAction(done))}
      />
    </div>
  );
}

function describeAction({ type, member }: MemberAction): string {
  switch (type) {
    case "edit":
      return `${member.full_name}'s details were saved.`;
    case "change-role":
      return `${member.full_name}'s role was changed.`;
    case "deactivate":
      return member.is_active
        ? `${member.full_name} was deactivated and signed out.`
        : `${member.full_name} can sign in again.`;
    case "remove":
      return `${member.full_name} was removed from your store.`;
  }
}

type MemberFilter = MemberRole | "all" | "inactive";

const EMPTY_TITLES: Record<MemberFilter, string> = {
  all: "No members yet",
  manager: "No managers yet",
  cashier: "No cashiers yet",
  inactive: "Nobody is inactive",
};

function matchesFilter(member: Member, filter: MemberFilter): boolean {
  if (filter === "inactive") {
    return !member.is_active;
  }
  return filter === "all" || member.role === filter;
}

interface TeamMembersProps {
  members: Member[];
  onAction: (action: MemberAction) => void;
}

function TeamMembers({ members, onAction }: TeamMembersProps) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<MemberFilter>("all");
  const [selectedPage, setPage] = useState(1);

  const count = (value: MemberFilter) =>
    members.filter((member) => matchesFilter(member, value)).length;
  const text = search.trim().toLowerCase();
  const visible = members.filter(
    (member) =>
      matchesFilter(member, filter) &&
      [member.full_name, member.username, member.email, member.phone].some((value) =>
        value?.toLowerCase().includes(text),
      ),
  );
  // Removing the only person on the last page leaves that page empty, so step back.
  const page = Math.min(selectedPage, Math.max(1, Math.ceil(visible.length / PAGE_SIZE)));
  const onPage = visible.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <FilterChips
          label="Show"
          value={filter}
          onChange={(value) => {
            setFilter(value);
            setPage(1);
          }}
          options={[
            { value: "all", label: "Everyone", count: members.length },
            { value: "manager", label: "Managers", count: count("manager") },
            { value: "cashier", label: "Cashiers", count: count("cashier") },
            { value: "inactive", label: "Inactive", count: count("inactive") },
          ]}
        />
        <SearchInput
          label="Search your team"
          placeholder="Search name, email, phone"
          value={search}
          onChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
          className="sm:max-w-64"
        />
      </div>
      {visible.length > 0 ? (
        <>
          <MemberList members={onPage} onAction={onAction} />
          <Pagination
            label="Team pages"
            page={page}
            pageSize={PAGE_SIZE}
            total={visible.length}
            onChange={setPage}
          />
        </>
      ) : (
        <EmptyState
          icon={UsersRound}
          title={text ? "Nobody matches your search" : EMPTY_TITLES[filter]}
        />
      )}
    </div>
  );
}
