import { useMutation } from "@tanstack/react-query";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useState } from "react";
import { Mail } from "lucide-react";
import { forgotPasswordRequest } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/forgot-password")({
  beforeLoad: ({ context }) => {
    if (context.auth.isAuthenticated) {
      throw redirect({ to: "/" });
    }
  },
  component: ForgotPasswordPage,
});

function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [clientError, setClientError] = useState("");

  const forgotMutation = useMutation({
    mutationFn: () => forgotPasswordRequest(email.trim()),
  });

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setClientError("");
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setClientError("Please enter a valid email address.");
      return;
    }
    forgotMutation.mutate();
  }

  return (
    <div className="mx-auto flex max-w-md flex-col gap-4 py-10">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Mail className="h-5 w-5" />
            Forgot Password
          </CardTitle>
          <CardDescription>
            Enter your registered email address to receive a password reset link.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {forgotMutation.isSuccess ? (
            <div className="space-y-4 rounded-md border bg-muted/40 p-4 text-sm">
              <p className="font-medium text-foreground">{forgotMutation.data.message}</p>
              <Link to="/login" className="inline-block w-full">
                <Button type="button" className="w-full">
                  Back to Sign In
                </Button>
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <label htmlFor="forgot_email" className="text-sm font-medium">
                  Email Address
                </label>
                <Input
                  id="forgot_email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="abebe@example.com"
                  required
                />
              </div>

              {(clientError || forgotMutation.error?.message) && (
                <p className="text-sm font-medium text-destructive">
                  {clientError || forgotMutation.error?.message}
                </p>
              )}

              <Button type="submit" className="w-full" disabled={forgotMutation.isPending}>
                {forgotMutation.isPending ? "Sending..." : "Send Reset Link"}
              </Button>
            </form>
          )}

          <p className="text-center text-sm text-muted-foreground">
            Remembered your password?{" "}
            <Link to="/login" className="font-medium text-primary underline-offset-4 hover:underline">
              Sign in
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
