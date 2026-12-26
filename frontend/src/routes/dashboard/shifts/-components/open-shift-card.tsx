import { FormField } from "@/components/form-field";
import { FormStatus } from "@/components/form-status";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useForm } from "@/lib/use-form";
import { useOpenShift } from "../-queries";
import { openShiftSchema } from "../-schema";

/** Shown when the user has no open shift. */
export function OpenShiftCard({ onOpened }: { onOpened: () => void }) {
  const open = useOpenShift();
  const form = useForm({
    schema: openShiftSchema,
    initialValues: { opening_float: "" },
    onSubmit: async (input) => {
      await open.mutateAsync(input);
      onOpened();
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Open a shift</CardTitle>
        <CardDescription>
          A shift is your time selling, from when you start until you finish.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <ol className="list-decimal space-y-1.5 pl-5">
          <li>Before you sell, count the cash you already have for giving change.</li>
          <li>Sell as usual. EasyPOS adds up your cash sales.</li>
          <li>When you finish, count all the cash and close the shift. You see if any is missing.</li>
        </ol>
        <p className="text-muted-foreground">
          For example, if you start with 100 ETB and sell for 250 ETB in cash, you should have 350
          ETB at the end. Card and mobile money sales aren&apos;t counted.
        </p>
        <form onSubmit={form.handleSubmit} className="max-w-xs space-y-4" noValidate>
          <FormField
            {...form.field("opening_float")}
            label="Cash you start with (ETB)"
            hint="Enter 0 if you have none."
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
          />
          <FormStatus error={form.formError} />
          <Button type="submit" disabled={form.isSubmitting}>
            {form.isSubmitting ? "Opening..." : "Open shift"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
