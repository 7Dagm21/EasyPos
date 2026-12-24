import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { MemberRole } from "../-type";

interface RoleSelectProps {
  label: string;
  value: MemberRole;
  onChange: (role: MemberRole) => void;
  disabled?: boolean;
}

export function RoleSelect({ label, value, onChange, disabled }: RoleSelectProps) {
  return (
    <Select
      value={value}
      onValueChange={(role) => onChange(role as MemberRole)}
      disabled={disabled}
    >
      <SelectTrigger aria-label={label} className="w-28">
        <SelectValue />
      </SelectTrigger>
      <SelectContent position="popper">
        <SelectItem value="cashier">Cashier</SelectItem>
        <SelectItem value="manager">Manager</SelectItem>
      </SelectContent>
    </Select>
  );
}
