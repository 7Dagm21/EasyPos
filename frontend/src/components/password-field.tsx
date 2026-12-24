import { Eye, EyeOff } from "lucide-react";
import { type ComponentProps, useState } from "react";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";

/** A FormField for passwords with a button to show what was typed. */
export function PasswordField(props: Omit<ComponentProps<typeof FormField>, "type" | "trailing">) {
  const [isVisible, setIsVisible] = useState(false);
  const Icon = isVisible ? EyeOff : Eye;
  return (
    <FormField
      {...props}
      type={isVisible ? "text" : "password"}
      trailing={
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label={isVisible ? `Hide ${props.label}` : `Show ${props.label}`}
          onClick={() => setIsVisible((current) => !current)}
        >
          <Icon />
        </Button>
      }
    />
  );
}
