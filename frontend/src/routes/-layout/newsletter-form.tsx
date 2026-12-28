import { useMutation } from "@tanstack/react-query";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { email } from "@/lib/account-fields";
import { apiFetch } from "@/lib/api-client";
import { useForm } from "@/lib/use-form";

const newsletterSchema = z.object({ email });

function subscribe(input: { email: string }): Promise<void> {
  return apiFetch<void>("/auth/newsletter/", {
    method: "POST",
    body: JSON.stringify(input),
    skipAuth: true,
  });
}

/** For the navy footer, so its messages are white instead of FormField's red. */
export function NewsletterForm() {
  const newsletter = useMutation({ mutationFn: subscribe });
  const form = useForm({
    schema: newsletterSchema,
    initialValues: { email: "" },
    onSubmit: (input) => newsletter.mutateAsync(input),
  });
  const { error, ...field } = form.field("email");
  const problem = error ?? form.formError;

  return (
    <section aria-labelledby="newsletter-title">
      <h2 id="newsletter-title" className="font-semibold">
        Newsletter
      </h2>
      <p id="newsletter-hint" className="mt-4 leading-relaxed text-white/75">
        Get news about EasyPOS by email.
      </p>
      {form.isSaved ? (
        <p role="status" className="mt-4 font-medium break-words">
          Thank you. {form.values.email.trim()} is on the list.
        </p>
      ) : (
        <form onSubmit={form.handleSubmit} noValidate className="mt-4">
          <div className="flex gap-2">
            {/* Its own id, because the sign-in pages have an "email" field too. */}
            <Input
              {...field}
              id="newsletter-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              aria-label="Email for the newsletter"
              aria-invalid={error ? true : undefined}
              aria-describedby={problem ? "newsletter-problem" : "newsletter-hint"}
              className="h-10 border-white/25 bg-white/10 text-white placeholder:text-white/60 focus-visible:border-white focus-visible:ring-white/40 aria-invalid:border-white aria-invalid:ring-white/30"
            />
            <Button
              type="submit"
              isBusy={form.isSubmitting}
              className="h-10 bg-brand px-4 text-brand-foreground hover:bg-brand/85 focus-visible:ring-white/70"
            >
              Subscribe
            </Button>
          </div>
          {problem && (
            <p id="newsletter-problem" role="alert" className="mt-2 font-medium">
              {problem}
            </p>
          )}
        </form>
      )}
    </section>
  );
}
