import { useMutation } from "@tanstack/react-query";
import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { UserPlus } from "lucide-react";
import { registerRequest } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/register")({
  beforeLoad: ({ context }) => {
    if (context.auth.isAuthenticated) {
      throw redirect({ to: "/" });
    }
  },
  component: RegisterPage,
});

function RegisterPage() {
  const navigate = useNavigate();
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [clientError, setClientError] = useState("");

  const registerMutation = useMutation({
    mutationFn: () =>
      registerRequest({
        full_name: fullName.trim(),
        username: username.trim(),
        email: email.trim(),
        password,
        password_confirm: passwordConfirm,
      }),
    onSuccess: (data) => {
      void navigate({
        to: "/verify-otp",
        search: { email: data.user.email || email.trim() },
        state: { devOtp: data.dev_otp },
      });
    },
  });

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setClientError("");

    if (!fullName.trim() || !username.trim() || !email.trim() || !password || !passwordConfirm) {
      setClientError("All fields are required.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setClientError("Please enter a valid email address.");
      return;
    }
    if (password !== passwordConfirm) {
      setClientError("Passwords do not match.");
      return;
    }

    registerMutation.mutate();
  }

  const errorMessage = clientError || registerMutation.error?.message || "";

  return (
    <div className="mx-auto flex max-w-md flex-col gap-4 py-10">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserPlus className="h-5 w-5" />
            Create an EasyPOS Account
          </CardTitle>
          <CardDescription>
            Register your account. Email verification will be required before full access.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {registerMutation.isSuccess ? (
            <div className="space-y-4 rounded-md border bg-muted/40 p-4 text-sm">
              <p className="font-medium text-foreground">{registerMutation.data.message}</p>
              <p className="text-muted-foreground">
                Account <code className="font-mono">{registerMutation.data.user.username}</code> is
                created and awaiting email verification.
              </p>
              <Link to="/login" className="inline-block w-full">
                <Button type="button" className="w-full">
                  Go to Sign In
                </Button>
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3" noValidate>
              <div className="space-y-1.5">
                <label htmlFor="full_name" className="text-sm font-medium">
                  Full Name
                </label>
                <Input
                  id="full_name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Abebe Kebede"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="reg_username" className="text-sm font-medium">
                  Username
                </label>
                <Input
                  id="reg_username"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="abebe"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="email" className="text-sm font-medium">
                  Email Address
                </label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="abebe@example.com"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="reg_password" className="text-sm font-medium">
                  Password
                </label>
                <Input
                  id="reg_password"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="password_confirm" className="text-sm font-medium">
                  Confirm Password
                </label>
                <Input
                  id="password_confirm"
                  type="password"
                  autoComplete="new-password"
                  value={passwordConfirm}
                  onChange={(e) => setPasswordConfirm(e.target.value)}
                  placeholder="••••••••"
                  required
                />
              </div>

              {errorMessage && (
                <p className="text-sm font-medium text-destructive">{errorMessage}</p>
              )}

              <Button type="submit" className="w-full" disabled={registerMutation.isPending}>
                {registerMutation.isPending ? "Creating account..." : "Create Account"}
              </Button>
            </form>
          )}

          <p className="text-center text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link to="/login" className="font-medium text-primary underline-offset-4 hover:underline">
              Sign in
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
