import { z } from "zod";

export const notificationSearchSchema = z.object({
  unread: z.boolean().optional().catch(undefined),
  page: z.number().int().min(1).optional().catch(undefined),
});
