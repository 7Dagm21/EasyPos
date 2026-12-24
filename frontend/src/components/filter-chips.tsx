import { Button } from "@/components/ui/button";

interface FilterChipsProps<Value> {
  label: string;
  options: readonly { value: Value; label: string; count?: number }[];
  value: Value;
  onChange: (value: Value) => void;
}

/** A row of buttons where exactly one is chosen. */
export function FilterChips<Value extends string | number | null>({
  label,
  options,
  value,
  onChange,
}: FilterChipsProps<Value>) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => (
        <Button
          key={option.value}
          type="button"
          size="sm"
          variant={option.value === value ? "default" : "outline"}
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
          {option.count !== undefined && (
            <span className="tabular-nums opacity-70">{option.count}</span>
          )}
        </Button>
      ))}
    </div>
  );
}
