import { z } from 'zod'
import { equipmentSchema, goalSchema, levelSchema, muscleGroupSchema } from './common'

export const PROFILE_ID = 'profile'
export const PROFILE_SCHEMA_VERSION = 1

/**
 * What the engine knows about the athlete: the answers of the starting
 * interview. Everything but the level is optional, because a user who brings
 * their own workouts never answers the rest. Grows with the running part.
 */
export const profileSchema = z.object({
  strengthLevel: levelSchema,
  goal: goalSchema.optional(),
  /** Up to three muscle groups that get more weekly sets. */
  priorityMuscles: z.array(muscleGroupSchema).max(3).default([]),
  equipment: z.array(equipmentSchema).optional(),
  /** How long a strength session may take, in minutes. */
  maxSessionMin: z.number().int().min(20).max(180).optional(),
  /** Runs in a typical week; scales leg volume until running is programmed too. */
  runsPerWeek: z.number().int().min(0).max(14).optional(),
})

export type Profile = z.infer<typeof profileSchema>

export const defaultProfile: Profile = { strengthLevel: 'intermediate', priorityMuscles: [] }
