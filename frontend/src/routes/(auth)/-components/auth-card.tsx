import type { ReactNode } from "react";
import { Brand } from "@/components/brand";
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
    <div className="mx-auto mt-8 w-full max-w-sm space-y-6">
      <Card>
        <CardContent className="space-y-6">
          <div className="flex justify-center pt-2">
            <Brand />
          </div>
          <div className="space-y-1 text-center">
            <h1 className="text-xl font-semibold">{title}</h1>
            {description && <p className="text-sm text-muted-foreground">{description}</p>}
          </div>
          {children}
        </CardContent>
      </Card>
      {footer && <p className="text-center text-sm text-muted-foreground">{footer}</p>}
    </div>
  );
}

export const AUTH_LINK_CLASS = "font-medium text-primary underline-offset-4 hover:underline";
