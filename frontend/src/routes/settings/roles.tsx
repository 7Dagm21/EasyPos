import { createFileRoute } from "@tanstack/react-router";
import { Check, Minus } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import type { UserRole } from "@/auth/storage";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ROLE_ACCESS, ROLE_LABELS, ROLE_SUMMARIES } from "./-roles";

export const Route = createFileRoute("/settings/roles")({
  component: RolesPage,
});

const ROLES: readonly UserRole[] = ["owner", "manager", "cashier"];

function RolesPage() {
  const { user } = useAuth();

  return (
    <div className="space-y-6">
      <PageHeader title="Roles" description="A person's role decides what they can do in your store." />
      {ROLES.map((role) => (
        <RoleCard key={role} role={role} isYours={user?.role === role} />
      ))}
    </div>
  );
}

function RoleCard({ role, isYours }: { role: UserRole; isYours: boolean }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <h2>{ROLE_LABELS[role]}</h2>
          {isYours && <Badge variant="secondary">Your role</Badge>}
        </CardTitle>
        <CardDescription>{ROLE_SUMMARIES[role]}</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          {ROLE_ACCESS.map(({ action, roles }) => {
            const isAllowed = roles.includes(role);
            const Icon = isAllowed ? Check : Minus;
            return (
              <li
                key={action}
                className={`flex items-start gap-2 ${isAllowed ? "" : "text-muted-foreground"}`}
              >
                <Icon
                  className={`mt-0.5 size-4 shrink-0 ${isAllowed ? "text-primary" : ""}`}
                  aria-hidden="true"
                />
                <span>
                  {!isAllowed && <span className="sr-only">Not allowed: </span>}
                  {action}
                </span>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
