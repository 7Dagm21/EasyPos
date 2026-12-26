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

/** An amount of money that may be 0. */
export function moneyField(emptyMessage: string) {
  return z
    .string()
    .trim()
    .min(1, emptyMessage)
    .pipe(
      z.coerce
        .number<string>("Enter an amount.")
        .min(0, "This can't be negative.")
        .max(99_999_999, "This amount is too large.")
        .multipleOf(0.01, "Use at most 2 decimals."),
    );
}
