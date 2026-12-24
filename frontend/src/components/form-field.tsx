import { cn } from "cn";
import type { ComponentProps, ReactNode } from "react";
import { Input } from "@/components/ui/input";

interface FormFieldProps extends ComponentProps<typeof Input> {
  id: string;
  label: string;
  hint?: ReactNode;
  error?: string;
  /** Shown inside the end of the input, such as a button. */
  trailing?: ReactNode;
}

/** Labelled input with a hint, replaced by the validation message when there is one. */
export function FormField({ id, label, hint, error, trailing, className, ...inputProps }: FormFieldProps) {
  const message = error ?? hint;
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      <div className="relative">
        <Input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={message ? `${id}-message` : undefined}
          className={cn(trailing && "pr-9", className)}
          {...inputProps}
        />
        {trailing && <div className="absolute inset-y-0 right-1 flex items-center">{trailing}</div>}
      </div>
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
