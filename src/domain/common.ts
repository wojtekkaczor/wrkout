import { z } from 'zod'

/** Calendar day in the user's time zone, `YYYY-MM-DD`. */
export const daySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD')
export type Day = z.infer<typeof daySchema>

export const MUSCLE_GROUPS = [
  'chest',
  'back',
  'shoulders',
  'biceps',
  'triceps',
  'quads',
  'hamstrings',
  'glutes',
  'calves',
  'abs',
] as const
export const muscleGroupSchema = z.enum(MUSCLE_GROUPS)
export type MuscleGroup = z.infer<typeof muscleGroupSchema>

/** Role of an exercise within a session: main lift, supplementary lift, accessory work. */
export const TIERS = ['main', 'supplementary', 'accessory'] as const
export const tierSchema = z.enum(TIERS)
export type Tier = z.infer<typeof tierSchema>

/** Training experience; sets how close to failure the engine lets a block get. */
export const LEVELS = ['beginner', 'intermediate', 'advanced'] as const
export const levelSchema = z.enum(LEVELS)
export type Level = z.infer<typeof levelSchema>

/** What a training plan is mainly for; sets rep ranges and weekly volume. */
export const GOALS = ['physique', 'strength', 'fitness'] as const
export const goalSchema = z.enum(GOALS)
export type Goal = z.infer<typeof goalSchema>

/**
 * What the user can train with. `gym` covers everything; the other two
 * describe a home setup, on top of bodyweight work.
 */
export const EQUIPMENT = ['gym', 'dumbbells', 'pullup_bar'] as const
export const equipmentSchema = z.enum(EQUIPMENT)
export type Equipment = z.infer<typeof equipmentSchema>

/** The movement or muscle a slot of a session is there for. */
export const SLOT_ROLES = [
  'push_horizontal',
  'push_vertical',
  'pull_horizontal',
  'pull_vertical',
  'squat',
  'hinge',
  'single_leg',
  'iso_delts_side',
  'iso_delts_rear',
  'iso_biceps',
  'iso_triceps',
  'iso_quads',
  'iso_hamstrings',
  'iso_glutes',
  'iso_calves',
  'iso_abs',
  'iso_chest',
  'iso_back',
] as const
export const slotRoleSchema = z.enum(SLOT_ROLES)
export type SlotRole = z.infer<typeof slotRoleSchema>

export const SESSION_FOCUSES = ['upper', 'lower', 'full', 'push', 'pull', 'legs'] as const
export const sessionFocusSchema = z.enum(SESSION_FOCUSES)
export type SessionFocus = z.infer<typeof sessionFocusSchema>

export const rirSchema = z.number().int().min(0).max(10)
export const rpeSchema = z.number().min(1).max(10)

/** Lifting tempo, e.g. `3010`; `xxxx` means "as fast as possible". */
export const tempoSchema = z.string().regex(/^[0-9xX]{4}$/, 'Expected four characters such as 3010')
