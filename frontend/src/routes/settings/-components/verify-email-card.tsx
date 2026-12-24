import { type FormEvent, useState } from "react";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useResendEmailCode, useVerifyEmail } from "../-queries";
import { emailCodeSchema } from "../-schema";
import { FormStatus } from "./form-status";

/** Shown until a changed email is confirmed, because sign-in requires a verified email. */
export function VerifyEmailCard({ email }: { email: string }) {
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string>();
  const verify = useVerifyEmail();
  const resend = useResendEmailCode();

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const result = emailCodeSchema.safeParse(code);
    setCodeError(result.error?.issues[0].message);
    resend.reset();
    if (result.success) {
      verify.mutate({ email, otp: result.data });
    }
  }

  function handleResend() {
    setCodeError(undefined);
    verify.reset();
    resend.mutate(email);
  }

  return (
    <Card className="ring-warning/40">
      <CardHeader>
        <CardTitle>Verify your email</CardTitle>
        <CardDescription>
          Enter the 6-digit code sent to {email}. You need a verified email the next time you sign
          in.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="max-w-48">
            <FormField
              id="email_code"
              label="Verification code"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              error={codeError}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
            />
          </div>
          <FormStatus
            error={verify.error?.message ?? resend.error?.message}
            success={
              resend.data &&
              (resend.data.dev_otp
                ? `New code sent. Local development code: ${resend.data.dev_otp}`
                : "New code sent.")
            }
          />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={verify.isPending}>
              {verify.isPending ? "Verifying..." : "Verify email"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handleResend}
              disabled={resend.isPending}
            >
              {resend.isPending ? "Sending..." : "Send a new code"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
