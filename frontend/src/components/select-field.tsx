import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface SelectFieldProps<Value extends string> {
  id: string;
  label: string;
  options: readonly { value: Value; label: string }[];
  value: Value | "";
  onChange: (value: Value) => void;
  placeholder?: string;
  error?: string;
}

/** Labelled dropdown that matches FormField. */
export function SelectField<Value extends string>({
  id,
  label,
  options,
  value,
  onChange,
  placeholder,
  error,
}: SelectFieldProps<Value>) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      <Select value={value} onValueChange={(next) => onChange(next as Value)}>
        <SelectTrigger
          id={id}
          className="w-full"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-message` : undefined}
        >
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {error && (
        <p id={`${id}-message`} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
