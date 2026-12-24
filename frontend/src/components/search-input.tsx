import { cn } from "cn";
import { Search } from "lucide-react";
import type { ComponentProps } from "react";
import { Input } from "@/components/ui/input";

interface SearchInputProps extends Omit<ComponentProps<typeof Input>, "type" | "onChange"> {
  /** Read by screen readers; the placeholder is only a hint. */
  label: string;
  onChange: (value: string) => void;
}

export function SearchInput({ label, onChange, className, ...props }: SearchInputProps) {
  return (
    <div className={cn("relative w-full max-w-md", className)}>
      <Search
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
      <Input
        type="search"
        aria-label={label}
        className="pl-9"
        onChange={(event) => onChange(event.target.value)}
        {...props}
      />
    </div>
  );
}
