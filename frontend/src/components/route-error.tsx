import { useQueryErrorResetBoundary } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { useEffect } from "react";
import { ErrorState } from "@/components/error-state";

interface RouteErrorProps {
  title: string;
  error: unknown;
}

export function RouteError({ title, error }: RouteErrorProps) {
  const router = useRouter();
  const queryErrorResetBoundary = useQueryErrorResetBoundary();

  useEffect(() => {
    queryErrorResetBoundary.reset();
  }, [queryErrorResetBoundary]);

  return (
    <ErrorState
      title={title}
      message={error instanceof Error ? error.message : "An unexpected error occurred."}
      onRetry={() => void router.invalidate()}
    />
  );
}
