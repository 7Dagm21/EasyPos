import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { KeyRound } from "lucide-react";
import { useAuth } from "@/auth/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useLogin } from "./-queries";
import { loginSchema, loginSearchSchema } from "./-schema";

export const Route = createFileRoute("/login/")({
  validateSearch: loginSearchSchema,
  beforeLoad: ({ context, search }) => {
    if (context.auth.isAuthenticated) {
      // `href`, not `to`: the saved location can include a query string.
      throw redirect({ href: search.redirect });
    }
  },
  component: LoginPage,
});

function LoginPage() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const { redirect: redirectTarget } = Route.useSearch();

  const [username, setUsername] = useState("cashier1");
  const [pin, setPin] = useState("1234");

  useEffect(() => {
    if (isAuthenticated) {
      void navigate({ href: redirectTarget });
    }
  }, [isAuthenticated, navigate, redirectTarget]);

  const [formError, setFormError] = useState<string | null>(null);
  const loginMutation = useLogin();
  const errorMessage = formError ?? loginMutation.error?.message;

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const result = loginSchema.safeParse({ username, password: pin });
    if (!result.success) {
      setFormError(result.error.issues[0].message);
      return;
    }
    setFormError(null);
    loginMutation.mutate(result.data);
  }

  return (
    <div className="mx-auto flex max-w-md flex-col gap-4 py-10">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <KeyRound className="h-5 w-5" />
            Sign in to EasyPOS
          </CardTitle>
          <CardDescription>
            Authenticate with your cashier or manager account to open the POS terminal.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="username" className="text-sm font-medium">
                Username
              </label>
              <Input
                id="username"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="cashier1"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="pin" className="text-sm font-medium">
                PIN / Password
              </label>
              <Input
                id="pin"
                type="password"
                autoComplete="current-password"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="••••"
                required
              />
            </div>

            {errorMessage && (
              <div className="space-y-1 text-sm font-medium text-destructive">
                <p>{errorMessage}</p>
                {errorMessage.toLowerCase().includes("not verified") && (
                  <Link
                    to="/verify-otp"
                    className="inline-block text-xs font-medium text-primary underline-offset-4 hover:underline"
                  >
                    Verify your email with OTP
                  </Link>
                )}
              </div>
            )}

            <Button type="submit" className="w-full" disabled={loginMutation.isPending}>
              {loginMutation.isPending ? "Signing in..." : "Sign in"}
            </Button>
          </form>

          <div className="rounded-md border bg-muted/40 p-3 text-xs text-muted-foreground">
            <p className="font-medium text-foreground">Seeded Local Accounts</p>
            <p className="mt-1">
              Cashier: <code className="font-mono">cashier1</code> / PIN{" "}
              <code className="font-mono">1234</code>
            </p>
            <p>
              Manager: <code className="font-mono">manager1</code> / PIN{" "}
              <code className="font-mono">9999</code>
            </p>
          </div>

          <div className="flex flex-col gap-1 text-center text-sm text-muted-foreground">
            <Link
              to="/forgot-password"
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              Forgot password?
            </Link>
            <p>
              Don&apos;t have an account?{" "}
              <Link to="/register" className="font-medium text-primary underline-offset-4 hover:underline">
                Register
              </Link>
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
