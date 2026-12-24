import { createFileRoute, redirect } from "@tanstack/react-router";
import { SETTINGS_GROUPS, visibleGroups } from "@/routes/-layout/navigation";

export const Route = createFileRoute("/settings/")({
  beforeLoad: ({ context }) => {
    // Overview for owners and managers, Workspaces for cashiers, Profile without a store.
    const [firstGroup] = visibleGroups(SETTINGS_GROUPS, context.auth.user?.role);
    throw redirect({ to: firstGroup.pages[0].to, replace: true });
  },
});
