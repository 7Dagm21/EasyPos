import type { ReactNode } from "react";
import { Brand } from "@/components/brand";
import { Reveal } from "@/components/reveal";
import { Card, CardContent } from "@/components/ui/card";

interface AuthCardProps {
  title: string;
  description?: ReactNode;
  children: ReactNode;
  /** Below the card: the way to another page. */
  footer?: ReactNode;
}

export function AuthCard({ title, description, children, footer }: AuthCardProps) {
  return (
    <Reveal className="mx-auto mt-6 mb-10 w-full max-w-md space-y-6 lg:mt-10">
      <Card className="sm:[--card-spacing:--spacing(8)]">
        <CardContent className="space-y-6">
          <div className="flex justify-center pt-2">
            <Brand />
          </div>
          <Reveal delay={120} className="space-y-1 text-center">
            <h1 className="text-2xl font-semibold tracking-tight text-primary">{title}</h1>
            {description && <p className="text-sm text-muted-foreground">{description}</p>}
          </Reveal>
          <Reveal delay={220}>{children}</Reveal>
        </CardContent>
      </Card>
      {footer && <p className="text-center text-sm text-muted-foreground">{footer}</p>}
    </Reveal>
  );
}

export const AUTH_LINK_CLASS = "font-medium text-primary underline-offset-4 hover:underline";
