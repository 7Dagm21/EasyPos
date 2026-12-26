import { Input } from "@/components/ui/input";

interface DateFilterProps {
  label: string;
  /** "YYYY-MM-DD" */
  value?: string;
  min?: string;
  max?: string;
  onChange: (value: string | undefined) => void;
}

/** Labelled day picker for a list or report. */
export function DateFilter({ label, value = "", onChange, ...limits }: DateFilterProps) {
  return (
    <label className="min-w-0 flex-1 space-y-1.5 text-sm font-medium sm:flex-none">
      <span className="block">{label}</span>
      <Input
        type="date"
        value={value}
        onChange={(event) => onChange(event.target.value || undefined)}
        {...limits}
      />
    </label>
  );
}
