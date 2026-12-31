import { z } from 'zod';

export const drillStateSchema = z.object({
  taken: z.array(z.string().max(60)).max(200),
  takeaway: z.object({ choice: z.string().max(20).nullable(), correct: z.boolean(), attempts: z.number().int().min(0).max(1000) }),
});
export type DrillWidgetState = z.infer<typeof drillStateSchema>;
export const DEFAULT_DRILL_STATE: DrillWidgetState = { taken: [], takeaway: { choice: null, correct: false, attempts: 0 } };
