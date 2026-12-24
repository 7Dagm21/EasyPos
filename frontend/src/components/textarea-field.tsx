import type { ComponentProps } from "react";
import { Textarea } from "@/components/ui/textarea";

interface TextareaFieldProps extends ComponentProps<typeof Textarea> {
  id: string;
  label: string;
  error?: string;
}

/** Labelled text box for longer text, matching FormField. */
export function TextareaField({ id, label, error, ...props }: TextareaFieldProps) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      <Textarea
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-message` : undefined}
        {...props}
      />
      {error && (
        <p id={`${id}-message`} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
