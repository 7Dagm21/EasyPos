import { cn } from "cn";
import type { ComponentProps } from "react";

const SIZES = {
  default: "max-w-7xl",
  /** For forms and settings, which are hard to read when stretched. */
  narrow: "max-w-5xl",
} as const;

interface ContainerProps extends ComponentProps<"div"> {
  size?: keyof typeof SIZES;
}

/** Centers content in the available space, up to a maximum width, with side padding. */
export function Container({ size = "default", className, ...props }: ContainerProps) {
  return <div className={cn("mx-auto w-full px-4 lg:px-8", SIZES[size], className)} {...props} />;
}
