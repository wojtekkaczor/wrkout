import { z } from 'zod'
import { daySchema, type Day } from './common'
import { weekdaySchema } from './settings'

export const BLOCK_SCHEMA_VERSION = 1

/**
 * A training block: several working weeks followed by one deload week.
 * Its week is a list of "Moje treningi" with the day each is done on; the
 * block points at those documents instead of copying them, so editing a
 * workout edits the plan. An active block means programming is on; without
 * one the app is a journal. See docs/06-model-danych.md §4.3.
 */
export const blockSchema = z.object({
  index: z.number().int().positive(),
  /** First day of week 1. Weeks are counted from here by the calendar. */
  startDate: daySchema,
  workWeeks: z.number().int().min(3).max(6),
  status: z.enum(['active', 'done']),
  sessions: z
    .array(z.object({ templateId: z.string().min(1), day: weekdaySchema }))
    .min(1)
    .max(14),
  source: z.enum(['engine', 'user', 'ai']),
})

export type Block = z.infer<typeof blockSchema>

/** Derived from the start date so two devices create the same block. */
export function blockId(startDate: Day): string {
  return `block:${startDate}`
}
