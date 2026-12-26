import { z } from "zod";

/** Without days, the report covers the last 30. */
export const reportSearchSchema = z.object({
  from: z.iso.date().optional().catch(undefined),
  to: z.iso.date().optional().catch(undefined),
});
