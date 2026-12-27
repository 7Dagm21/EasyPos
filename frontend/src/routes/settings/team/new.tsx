import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import type { z } from "zod";
import { useAuth } from "@/auth/AuthContext";
import { BackLink } from "@/components/back-link";
import { FormField } from "@/components/form-field";
import { FormStatus } from "@/components/form-status";
import { PageHeader } from "@/components/page-header";
import { PasswordField } from "@/components/password-field";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useForm } from "@/lib/use-form";
import { RolePicker } from "../-components/role-picker";
import { profileQueryOptions, useAddMember } from "../-queries";
import { memberSchema } from "../-schema";

export const Route = createFileRoute("/settings/team/new")({
  component: NewMemberPage,
});

const EMPTY: z.input<typeof memberSchema> = {
  full_name: "",
  username: "",
  email: "",
  phone: "",
  password: "",
  role: "cashier",
};

function NewMemberPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  // Managers may add cashiers only.
  const canChooseRole = user?.role === "owner";
  const { data: profile } = useQuery(profileQueryOptions());
  const add = useAddMember();
  const form = useForm({
    schema: memberSchema,
    initialValues: EMPTY,
    onSubmit: async (input) => {
      const { id } = await add.mutateAsync(input);
      await navigate({ to: "/settings/team", search: { added: id }, replace: true });
    },
  });
  const title = canChooseRole ? "Add member" : "Add cashier";

  return (
    <div className="space-y-6">
      <BackLink to="/settings/team">Team</BackLink>
      <PageHeader
        title={title}
        description={`They will work in ${profile?.workspace?.name ?? "your store"}. They sign in with this email and password, so share both with them.`}
      />
      <Card>
        <CardContent>
          <form onSubmit={form.handleSubmit} className="space-y-5" noValidate>
            <div className="grid items-start gap-5 sm:grid-cols-2">
              <FormField {...form.field("full_name")} label="Full name" autoComplete="off" />
              <FormField {...form.field("username")} label="Username" autoComplete="off" />
              <FormField {...form.field("email")} type="email" label="Email" autoComplete="off" />
              <FormField
                {...form.field("phone")}
                type="tel"
                label="Phone number (optional)"
                placeholder="0911223344"
                autoComplete="off"
              />
            </div>
            <PasswordField
              {...form.field("password")}
              label="Password"
              hint="At least 8 characters. They can change it later in Security."
              autoComplete="new-password"
            />
            {canChooseRole && (
              <RolePicker
                value={form.values.role}
                onChange={(role) => form.setValue("role", role)}
              />
            )}
            <FormStatus error={form.formError} />
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="outline" asChild>
                <Link to="/settings/team">Cancel</Link>
              </Button>
              <Button type="submit" isBusy={form.isSubmitting}>
                {form.isSubmitting ? "Adding..." : title}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
