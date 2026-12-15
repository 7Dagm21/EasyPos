import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { healthQueryOptions } from "@/api/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const Route = createFileRoute("/")({
  loader: ({ context: { queryClient } }) => queryClient.ensureQueryData(healthQueryOptions()).catch(() => null),
  component: DashboardPage,
});

function DashboardPage() {
  const { data: health, isPending, error } = useQuery(healthQueryOptions());

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">EasyPOS Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            TanStack Router, TanStack Query + Fetch API, Tailwind CSS v4, and shadcn/ui.
          </p>
        </div>
        <Button asChild>
          <Link to="/checkout">Open Checkout</Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Backend Health</CardTitle>
          <CardDescription>Live connectivity check to `/api/health/`</CardDescription>
        </CardHeader>
        <CardContent className="flex items-center gap-3">
          {error ? (
            <Badge variant="destructive">
              Error: {error instanceof Error ? error.message : "Failed to reach backend API"}
            </Badge>
          ) : isPending ? (
            <Badge variant="secondary">Checking...</Badge>
          ) : (
            <Badge>
              {health.status.toUpperCase()} — {health.service}
            </Badge>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
