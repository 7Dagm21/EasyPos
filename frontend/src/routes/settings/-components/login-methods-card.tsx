import { Link } from "@tanstack/react-router";
import { FormStatus } from "@/components/form-status";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useUpdateLoginMethods } from "../-queries";
import type { LoginMethods, Profile } from "../-type";
import { SettingSwitch } from "./setting-switch";

const METHODS: readonly { name: keyof LoginMethods; label: string }[] = [
  { name: "username", label: "Username" },
  { name: "email", label: "Email" },
  { name: "phone", label: "Phone number" },
];

export function LoginMethodsCard({ profile }: { profile: Profile }) {
  const update = useUpdateLoginMethods();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Sign in with</CardTitle>
        <CardDescription>Choose what works on the sign-in page. Keep at least one on.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {METHODS.map(({ name, label }) => (
          <SettingSwitch
            key={name}
            label={label}
            description={
              profile[name] || (
                <>
                  Not added yet.{" "}
                  <Link
                    to="/settings/profile"
                    className="text-primary underline underline-offset-4"
                  >
                    Add it in your profile
                  </Link>
                </>
              )
            }
            checked={Boolean(profile[name]) && profile.login_methods[name]}
            disabled={!profile[name] || update.isPending}
            onChange={(checked) => update.mutate({ [name]: checked })}
          />
        ))}
        <FormStatus error={update.error?.message} />
      </CardContent>
    </Card>
  );
}
