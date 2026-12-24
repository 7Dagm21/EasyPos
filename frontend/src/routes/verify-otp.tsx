import { useMutation } from "@tanstack/react-query";
import { createFileRoute, Link, redirect, useLocation } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { MailCheck } from "lucide-react";
import { resendOtpRequest, verifyOtpRequest } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

declare module "@tanstack/react-router" {
  interface HistoryState {
    devOtp?: string;
  }
}

interface VerifyOtpSearch {
  email?: string;
}

export const Route = createFileRoute("/verify-otp")({
  validateSearch: (search: Record<string, unknown>): VerifyOtpSearch => ({
    email: typeof search.email === "string" ? search.email : "",
  }),
  beforeLoad: ({ context }) => {
    if (context.auth.isAuthenticated) {
      throw redirect({ to: "/" });
    }
  },
  component: VerifyOtpPage,
});

function VerifyOtpPage() {
  const { email: initialEmail } = Route.useSearch();
  const initialDevOtp = useLocation({ select: (location) => location.state.devOtp });
  const [devOtp, setDevOtp] = useState(initialDevOtp);
  const [email, setEmail] = useState(initialEmail || "");
  const [otp, setOtp] = useState("");
  const [clientError, setClientError] = useState("");
  const [cooldown, setCooldown] = useState(initialEmail ? 60 : 0);
  const [resendMessage, setResendMessage] = useState("");

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((prev) => Math.max(0, prev - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const verifyMutation = useMutation({
    mutationFn: () => verifyOtpRequest({ email: email.trim(), otp: otp.trim() }),
  });

  const resendMutation = useMutation({
    mutationFn: () => resendOtpRequest(email.trim()),
    onSuccess: (data) => {
      setResendMessage(data.message);
      setDevOtp(data.dev_otp);
      setCooldown(60);
    },
  });

  function handleVerify(event: React.FormEvent) {
    event.preventDefault();
    setClientError("");
    setResendMessage("");

    if (!email.trim()) {
      setClientError("Email address is required.");
      return;
    }
    if (!/^\d{6}$/.test(otp.trim())) {
      setClientError("Please enter the 6-digit numeric verification code.");
      return;
    }

    verifyMutation.mutate();
  }

  function handleResend() {
    setClientError("");
    setResendMessage("");
    if (!email.trim()) {
      setClientError("Please enter your email address to resend the code.");
      return;
    }
    resendMutation.mutate();
  }

  const errorMessage =
    clientError || verifyMutation.error?.message || resendMutation.error?.message || "";

  return (
    <div className="mx-auto flex max-w-md flex-col gap-4 py-10">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MailCheck className="h-5 w-5" />
            Verify Your Email
          </CardTitle>
          <CardDescription>
            Enter the 6-digit verification code sent to your email address.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {verifyMutation.isSuccess ? (
            <div className="space-y-4 rounded-md border bg-muted/40 p-4 text-sm">
              <p className="font-medium text-foreground">{verifyMutation.data.message}</p>
              <Link to="/login" className="inline-block w-full">
                <Button type="button" className="w-full">
                  Proceed to Sign In
                </Button>
              </Link>
            </div>
          ) : (
            <form onSubmit={handleVerify} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <label htmlFor="verify_email" className="text-sm font-medium">
                  Email Address
                </label>
                <Input
                  id="verify_email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="abebe@example.com"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="otp_code" className="text-sm font-medium">
                  6-Digit Verification Code
                </label>
                <Input
                  id="otp_code"
                  inputMode="numeric"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="123456"
                  className="text-center font-mono text-lg tracking-widest"
                  required
                />
              </div>

              {devOtp && (
                <div className="flex items-center justify-between gap-3 rounded-md border border-dashed bg-muted/40 p-3">
                  <div>
                    <p className="text-xs text-muted-foreground">Development only: your code</p>
                    <p className="font-mono text-lg tracking-widest">{devOtp}</p>
                  </div>
                  <Button type="button" variant="outline" size="sm" onClick={() => setOtp(devOtp)}>
                    Use code
                  </Button>
                </div>
              )}

              {errorMessage && (
                <p className="text-sm font-medium text-destructive">{errorMessage}</p>
              )}
              {resendMessage && (
                <p className="text-sm font-medium text-emerald-600">{resendMessage}</p>
              )}

              <Button type="submit" className="w-full" disabled={verifyMutation.isPending}>
                {verifyMutation.isPending ? "Verifying..." : "Verify Email"}
              </Button>

              <Button
                type="button"
                variant="outline"
                className="w-full"
                disabled={cooldown > 0 || resendMutation.isPending}
                onClick={handleResend}
              >
                {resendMutation.isPending
                  ? "Sending..."
                  : cooldown > 0
                    ? `Resend OTP (${cooldown}s)`
                    : "Resend OTP"}
              </Button>
            </form>
          )}

          <p className="text-center text-sm text-muted-foreground">
            Back to{" "}
            <Link to="/login" className="font-medium text-primary underline-offset-4 hover:underline">
              Sign in
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
