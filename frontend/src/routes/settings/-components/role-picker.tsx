import type { MemberRole } from "../-type";
import { ROLE_LABELS, ROLE_SUMMARIES } from "../-roles";

const ROLES: readonly MemberRole[] = ["cashier", "manager"];

interface RolePickerProps {
  value: MemberRole;
  onChange: (role: MemberRole) => void;
}

export function RolePicker({ value, onChange }: RolePickerProps) {
  return (
    <fieldset className="space-y-2">
      <legend className="mb-1.5 text-sm font-medium">Role</legend>
      {ROLES.map((role) => (
        <label
          key={role}
          className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm transition-colors hover:bg-muted has-checked:border-primary has-checked:bg-accent has-focus-visible:ring-2 has-focus-visible:ring-ring"
        >
          <input
            type="radio"
            name="role"
            value={role}
            checked={role === value}
            onChange={() => onChange(role)}
            className="mt-0.5 size-4 shrink-0 accent-primary outline-none"
          />
          <span>
            <span className="block font-medium">{ROLE_LABELS[role]}</span>
            <span className="block text-muted-foreground">{ROLE_SUMMARIES[role]}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
