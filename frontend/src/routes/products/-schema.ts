import { z } from "zod";

export const CATALOG_SORTS = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "updated", label: "Recently updated" },
  { value: "price_low", label: "Price: low to high" },
  { value: "price_high", label: "Price: high to low" },
  { value: "name", label: "Name: A to Z" },
] as const;

/** Days since a product was added, including today. */
export const CATALOG_ADDED = [
  { value: "1", label: "Added today" },
  { value: "7", label: "Added in the last 7 days" },
  { value: "30", label: "Added in the last 30 days" },
] as const;

/** Kept in the address, so going back from a product returns to the same results. */
export const catalogSearchSchema = z.object({
  // A search for a number, such as 7, arrives as one.
  search: z.coerce.string().min(1).optional().catch(undefined),
  /** Set by the link to all products of a store. */
  store: z.number().int().min(1).optional().catch(undefined),
  category: z.coerce.string().min(1).optional().catch(undefined),
  added: z.coerce
    .string()
    .pipe(z.enum(CATALOG_ADDED.map(({ value }) => value)))
    .optional()
    .catch(undefined),
  /** Newest first when left out. */
  sort: z.enum(CATALOG_SORTS.map(({ value }) => value)).optional().catch(undefined),
  page: z.number().int().min(1).optional().catch(undefined),
});
