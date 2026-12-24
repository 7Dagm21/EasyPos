import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { CodeForm, type SentCode } from "@/components/code-form";
import { FormStatus } from "@/components/form-status";
import { PasswordField } from "@/components/password-field";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useForm } from "@/lib/use-form";
import { useConfirmOtp, useDisableOtp, useStartOtp } from "../-queries";
import { confirmPasswordSchema } from "../-schema";
import type { Profile } from "../-type";
import { SettingSwitch } from "./setting-switch";

/** What the server needs before the switch really changes. */
type Step = { type: "password" } | { type: "code"; password: string; sent: SentCode };

export function OtpCard({ profile }: { profile: Profile }) {
  const { phone, otp_enabled, otp_available } = profile;
  const [step, setStep] = useState<Step>();
  const start = useStartOtp();
  const confirm = useConfirmOtp();
  const disable = useDisableOtp();
  const close = () => setStep(undefined);

  async function handlePassword(password: string) {
    if (otp_enabled) {
      await disable.mutateAsync(password);
      close();
    } else {
      setStep({ type: "code", password, sent: await start.mutateAsync(password) });
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Sign-in codes</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <SettingSwitch
          label="Ask for a code when I sign in"
          description={
            !phone ? (
              <>
                You need a phone number.{" "}
                <Link to="/settings/profile" className="text-primary underline underline-offset-4">
                  Add it in your profile
                </Link>
              </>
            ) : !otp_available && !otp_enabled ? (
              "Text messages aren't set up on this server yet."
            ) : (
              `After your password, we text a code to ${phone}.`
            )
          }
          // Shows the choice while it is being confirmed, and goes back if that is cancelled.
          checked={step ? !otp_enabled : otp_enabled}
          disabled={!otp_enabled && (!phone || !otp_available)}
          onChange={() => (step ? close() : setStep({ type: "password" }))}
        />
        {step?.type === "password" && (
          <ConfirmPassword
            submitLabel={otp_enabled ? "Turn off codes" : "Send code"}
            onSubmit={handlePassword}
            onCancel={close}
          />
        )}
        {step?.type === "code" && (
          <CodeForm
            submitLabel="Turn on codes"
            sentCode={step.sent}
            onSubmit={async (otp) => {
              await confirm.mutateAsync(otp);
              close();
            }}
            onResend={() => start.mutateAsync(step.password)}
          >
            <Button type="button" variant="ghost" onClick={close}>
              Cancel
            </Button>
          </CodeForm>
        )}
      </CardContent>
    </Card>
  );
}

interface ConfirmPasswordProps {
  submitLabel: string;
  onSubmit: (password: string) => Promise<void>;
  onCancel: () => void;
}

function ConfirmPassword({ submitLabel, onSubmit, onCancel }: ConfirmPasswordProps) {
  const form = useForm({
    schema: confirmPasswordSchema,
    initialValues: { current_password: "" },
    onSubmit: ({ current_password }) => onSubmit(current_password),
  });
  // The page has another "current password" field, in the form that changes it.
  const field = { ...form.field("current_password"), id: "otp_password" };

  return (
    <form onSubmit={form.handleSubmit} className="space-y-4" noValidate>
      <PasswordField
        {...field}
        label="Current password"
        autoComplete="current-password"
        autoFocus
      />
      <FormStatus error={form.formError} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={form.isSubmitting}>
          {form.isSubmitting ? "Checking..." : submitLabel}
        </Button>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
