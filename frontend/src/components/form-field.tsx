import { cn } from "cn";
import type { ComponentProps, ReactNode } from "react";
import { Input } from "@/components/ui/input";

interface FormFieldProps extends ComponentProps<typeof Input> {
  id: string;
  label: string;
  hint?: ReactNode;
  error?: string;
}

/** Labelled input with a hint, replaced by the validation message when there is one. */
export function FormField({ id, label, hint, error, ...inputProps }: FormFieldProps) {
  const message = error ?? hint;
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      <Input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={message ? `${id}-message` : undefined}
        {...inputProps}
      />
      {message && (
        <p
          id={`${id}-message`}
          className={cn("text-sm", error ? "text-destructive" : "text-muted-foreground")}
        >
          {message}
        </p>
      )}
    </div>
  );
}
