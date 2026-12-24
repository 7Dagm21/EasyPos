import type { UserRole } from "@/auth/storage";
import { Badge } from "@/components/ui/badge";
import { ROLE_LABELS } from "../-roles";

const VARIANTS = { owner: "default", manager: "secondary", cashier: "outline" } as const;

interface RoleBadgeProps {
  role: UserRole;
  isInactive?: boolean;
}

export function RoleBadge({ role, isInactive = false }: RoleBadgeProps) {
  return (
    <span className="inline-flex gap-1.5">
      <Badge variant={VARIANTS[role]}>{ROLE_LABELS[role]}</Badge>
      {isInactive && <Badge variant="destructive">Inactive</Badge>}
    </span>
  );
}
