import { z } from "zod";

const MAX_UNITS = 1_000_000;

/** Form values are text. An empty field is an error here instead of silently becoming 0. */
export function unitsField(emptyMessage: string) {
  return z
    .string()
    .trim()
    .min(1, emptyMessage)
    .pipe(
      z.coerce
        .number<string>("Enter a number.")
        .int("Enter a whole number.")
        .min(0, "This can't be negative.")
        .max(MAX_UNITS, "This number is too large."),
    );
}
