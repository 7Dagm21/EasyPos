import { type ChangeEvent, type FormEvent, useState } from "react";
import { z } from "zod";
import { ApiError } from "@/lib/api-client";

type FieldErrors = Partial<Record<string, string>>;

interface UseFormOptions<Values extends Record<string, string>, Output> {
  schema: z.ZodType<Output, Values>;
  initialValues: Values;
  /** Called with valid data. Errors it throws are shown on the matching field or on the form. */
  onSubmit: (data: Output) => Promise<unknown>;
}

/** State for a form of text fields: validation, server errors, and submit status. */
export function useForm<Values extends Record<string, string>, Output>({
  schema,
  initialValues,
  onSubmit,
}: UseFormOptions<Values, Output>) {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string>();
  const [status, setStatus] = useState<"idle" | "submitting" | "saved">("idle");

  function setValue<Name extends keyof Values & string>(name: Name, value: Values[Name]) {
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
    setFormError(undefined);
    setStatus((current) => (current === "saved" ? "idle" : current));
  }

  function reset(next: Values = initialValues) {
    setValues(next);
    setErrors({});
    setFormError(undefined);
  }

  function showError(error: unknown) {
    const all = error instanceof ApiError ? Object.entries(error.fieldErrors) : [];
    const known = all.filter(([name]) => name in values);
    setErrors(Object.fromEntries(known));
    if (known.length === 0) {
      setFormError(error instanceof Error ? error.message : "Something went wrong. Try again.");
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (status === "submitting") {
      return;
    }
    setFormError(undefined);
    const result = schema.safeParse(values);
    if (!result.success) {
      const issues = z.flattenError(result.error).fieldErrors as Record<string, string[]>;
      setErrors(Object.fromEntries(Object.entries(issues).map(([name, list]) => [name, list[0]])));
      return;
    }
    setErrors({});
    setStatus("submitting");
    try {
      await onSubmit(result.data);
      setStatus("saved");
    } catch (error) {
      showError(error);
      setStatus("idle");
    }
  }

  /** Props for a FormField, PasswordField, or TextareaField. */
  function field(name: keyof Values & string) {
    return {
      id: name,
      name,
      value: values[name],
      error: errors[name],
      onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        setValue(name, event.target.value as Values[typeof name]),
    };
  }

  return {
    values,
    setValue,
    reset,
    field,
    handleSubmit,
    formError,
    isSubmitting: status === "submitting",
    isSaved: status === "saved",
  };
}
