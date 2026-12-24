import { useQueryErrorResetBoundary } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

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
    <Card className="border-destructive">
      <CardHeader>
        <CardTitle className="text-destructive">{title}</CardTitle>
        <CardDescription>
          {error instanceof Error ? error.message : "An unexpected error occurred."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button variant="outline" onClick={() => void router.invalidate()}>
          Retry
        </Button>
      </CardContent>
    </Card>
  );
}
