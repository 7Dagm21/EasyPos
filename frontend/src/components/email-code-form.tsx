import { type ReactNode, useEffect, useState } from "react";
import { z } from "zod";
import { FormField } from "@/components/form-field";
import { FormStatus } from "@/components/form-status";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api-client";
import { useForm } from "@/lib/use-form";

/** The server's default wait between codes. It sends the exact time when we ask too early. */
const RESEND_WAIT_SECONDS = 60;

const codeSchema = z.object({
  otp: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code from the email."),
});

export interface SentCode {
  /** The code itself. Sent only by local development servers. */
  dev_otp?: string;
}

interface EmailCodeFormProps {
  submitLabel: string;
  onSubmit: (code: string) => Promise<unknown>;
  onResend: () => Promise<SentCode>;
  /** The code that was just sent, or undefined when none was. */
  sentCode?: SentCode;
  /** More buttons beside "Send a new code". */
  children?: ReactNode;
}

/** Enter a code from an email, or ask for a new one. */
export function EmailCodeForm({
  submitLabel,
  onSubmit,
  onResend,
  sentCode,
  children,
}: EmailCodeFormProps) {
  const form = useForm({
    schema: codeSchema,
    initialValues: { otp: "" },
    onSubmit: ({ otp }) => onSubmit(otp),
  });
  const [devCode, setDevCode] = useState(sentCode?.dev_otp);
  const [wait, setWait] = useState(sentCode ? RESEND_WAIT_SECONDS : 0);
  const [resend, setResend] = useState<{ isSending?: boolean; error?: string; success?: string }>(
    {},
  );

  useEffect(() => {
    if (wait <= 0) {
      return;
    }
    const timer = window.setTimeout(() => setWait(wait - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [wait]);

  async function handleResend() {
    form.reset();
    setResend({ isSending: true });
    try {
      const sent = await onResend();
      setDevCode(sent.dev_otp);
      setWait(RESEND_WAIT_SECONDS);
      setResend({ success: "We sent a new code. Earlier codes no longer work." });
    } catch (error) {
      if (error instanceof ApiError) {
        const { retry_after } = (error.data ?? {}) as { retry_after?: string };
        setWait(Number(retry_after) || 0);
      }
      setResend({ error: error instanceof Error ? error.message : "Couldn't send the code." });
    }
  }

  return (
    <form
      onSubmit={(event) => {
        setResend({});
        void form.handleSubmit(event);
      }}
      className="space-y-4"
      noValidate
    >
      <FormField
        {...form.field("otp")}
        label="6-digit code"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        className="font-mono tracking-[0.3em]"
      />
      {devCode && (
        <p className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
          Development only. Your code is{" "}
          <span className="font-mono font-medium text-foreground">{devCode}</span>
        </p>
      )}
      <FormStatus error={form.formError ?? resend.error} success={resend.success} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={form.isSubmitting}>
          {form.isSubmitting ? "Checking..." : submitLabel}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={wait > 0 || resend.isSending}
          onClick={() => void handleResend()}
        >
          {resend.isSending
            ? "Sending..."
            : wait > 0
              ? `Send a new code (${wait}s)`
              : "Send a new code"}
        </Button>
        {children}
      </div>
    </form>
  );
}
