import { z } from 'zod'
import { daySchema, type Day } from './common'

export const PLANNED_SESSION_SCHEMA_VERSION = 1

/**
 * The user's decision about one session in one week. The week's sessions
 * themselves are derived from the block; a document exists only when the
 * user skipped a session or moved it to another day.
 */
export const plannedSessionSchema = z.object({
  weekStart: daySchema,
  templateId: z.string().min(1),
  status: z.enum(['planned', 'skipped']),
  /** Moved to this day of the same week. */
  date: daySchema.optional(),
  skipReason: z.string().max(200).optional(),
})

export type PlannedSession = z.infer<typeof plannedSessionSchema>

export function plannedSessionId(weekStart: Day, templateId: string): string {
  return `ps:${weekStart}:${templateId}`
}
