import { z } from 'zod'
import { levelSchema } from './common'

export const PROFILE_ID = 'profile'
export const PROFILE_SCHEMA_VERSION = 1

/** What the engine needs to know about the athlete. Grows with later milestones. */
export const profileSchema = z.object({
  strengthLevel: levelSchema,
})

export type Profile = z.infer<typeof profileSchema>

export const defaultProfile: Profile = { strengthLevel: 'intermediate' }
