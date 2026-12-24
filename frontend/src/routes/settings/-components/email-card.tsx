import { useState } from "react";
import { EmailCodeForm, type SentCode } from "@/components/email-code-form";
import { FormField } from "@/components/form-field";
import { FormStatus } from "@/components/form-status";
import { PasswordField } from "@/components/password-field";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useForm } from "@/lib/use-form";
import {
  useCancelEmailChange,
  useConfirmEmailChange,
  useResendEmailCode,
  useStartEmailChange,
} from "../-queries";
import { emailSchema } from "../-schema";
import type { Profile } from "../-type";

/** Shows the current email, then the form to change it, then the code for the new address. */
export function EmailCard({ profile }: { profile: Profile }) {
  const [isEditing, setIsEditing] = useState(false);
  const [sentCode, setSentCode] = useState<SentCode>();
  const { email, pending_email } = profile;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Email</CardTitle>
        <CardDescription className="break-words">
          {pending_email
            ? `Enter the code sent to ${pending_email}. ${email ? `Until then, ${email} stays in use.` : ""}`
            : email || "You haven't added an email. You need one to reset a forgotten password."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {pending_email ? (
          <ConfirmEmail key={pending_email} sentCode={sentCode} />
        ) : isEditing ? (
          <ChangeEmail
            currentEmail={email}
            onSent={(sent) => {
              setSentCode(sent);
              setIsEditing(false);
            }}
            onCancel={() => setIsEditing(false)}
          />
        ) : (
          <Button variant="outline" onClick={() => setIsEditing(true)}>
            {email ? "Change email" : "Add email"}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

interface ChangeEmailProps {
  currentEmail: string;
  onSent: (sent: SentCode) => void;
  onCancel: () => void;
}

function ChangeEmail({ currentEmail, onSent, onCancel }: ChangeEmailProps) {
  const start = useStartEmailChange(onSent);
  const form = useForm({
    schema: emailSchema.refine((data) => data.email !== currentEmail.toLowerCase(), {
      path: ["email"],
      message: "This is already your email.",
    }),
    initialValues: { email: "", current_password: "" },
    onSubmit: (input) => start.mutateAsync(input),
  });

  return (
    <form onSubmit={form.handleSubmit} className="space-y-4" noValidate>
      <FormField
        {...form.field("email")}
        type="email"
        label="New email"
        autoComplete="email"
        autoFocus
      />
      <PasswordField
        {...form.field("current_password")}
        label="Current password"
        autoComplete="current-password"
      />
      <FormStatus error={form.formError} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={form.isSubmitting}>
          {form.isSubmitting ? "Sending..." : "Send code"}
        </Button>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function ConfirmEmail({ sentCode }: { sentCode?: SentCode }) {
  const confirm = useConfirmEmailChange();
  const resend = useResendEmailCode();
  const cancel = useCancelEmailChange();

  return (
    <EmailCodeForm
      submitLabel="Confirm email"
      sentCode={sentCode}
      onSubmit={(otp) => confirm.mutateAsync(otp)}
      onResend={() => resend.mutateAsync()}
    >
      <Button
        type="button"
        variant="ghost"
        disabled={cancel.isPending}
        onClick={() => cancel.mutate()}
      >
        Keep current email
      </Button>
    </EmailCodeForm>
  );
}
