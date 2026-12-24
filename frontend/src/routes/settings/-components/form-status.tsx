interface FormStatusProps {
  error?: string;
  success?: string | false;
}

/** Result of the last save, announced to screen readers. */
export function FormStatus({ error, success }: FormStatusProps) {
  if (error) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {error}
      </p>
    );
  }
  return (
    <p role="status" className="text-sm text-success empty:hidden">
      {success}
    </p>
  );
}
