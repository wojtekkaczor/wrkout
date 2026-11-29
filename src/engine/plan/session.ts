import type {
  Day,
  Doc,
  Exercise,
  ExercisePrefs,
  Level,
  LoggedExercise,
  LoggedSet,
  Settings,
  Slot,
  WorkoutLog,
  WorkoutTemplate,
} from '@/domain'
import { ENGINE } from '../config'
import { exerciseEntries, prescribe, type Prescription } from '../strength/prescribe'
import { targetRir } from '../strength/rir'
import type { BlockWeek } from './block'

/** Load step of an exercise: its own setting, else the default for its equipment. */
export function incrementFor(
  exerciseId: string,
  exercise: Exercise | undefined,
  prefs: Map<string, ExercisePrefs>,
  increments: Settings['increments'],
): number {
  const own = prefs.get(exerciseId)?.increment
  if (own !== undefined) {
    return own
  }
  if (exercise?.incrementKind) {
    return increments[exercise.incrementKind]
  }
  if (exercise?.load === 'bodyweight' || exercise?.load === 'assisted') {
    return increments.bodyweight
  }
  return ENGINE.fallbackIncrementKg
}

/** A fixed amount with no target RIR is repeated, not progressed (docs/03 §5.6). */
export function isFixedWork(slot: Pick<Slot, 'range' | 'rir'>): boolean {
  return slot.range[0] === slot.range[1] && slot.rir === undefined
}

export type SessionInput = {
  template: WorkoutTemplate
  /** Finished workouts. */
  logs: Doc<WorkoutLog>[]
  exercises: Map<string, Exercise>
  prefs: Map<string, ExercisePrefs>
  increments: Settings['increments']
  level: Level
  week: BlockWeek
  /** The day of the workout. */
  date: Day
  bodyWeightKg?: number
}

export type PrescribedExercise = {
  slot: Slot
  prescription: Prescription
  /** The exercise as it goes into the workout, sets filled in and not yet done. */
  logged: LoggedExercise
}

/**
 * A session of the plan with today's numbers: for every slot the prescription
 * from the exercise's history and the sets to tick off.
 */
export function prescribeSession(input: SessionInput): PrescribedExercise[] {
  return input.template.slots.map((slot) => {
    const exercise = input.exercises.get(slot.exerciseId)
    const timed = exercise?.measure === 'time'
    const tier = slot.tier ?? exercise?.tier
    const fixed = isFixedWork(slot)
    const usesBodyWeight = exercise?.load === 'bodyweight' || exercise?.load === 'assisted'
    const prescription = prescribe({
      history: exerciseEntries(input.logs, slot.exerciseId, timed),
      today: input.date,
      sets: slot.sets,
      range: slot.range,
      targetRir: targetRir({ tier, week: input.week, level: input.level, slotRir: slot.rir }),
      week: input.week,
      increment: incrementFor(slot.exerciseId, exercise, input.prefs, input.increments),
      timed,
      fixed,
      offsetKg: usesBodyWeight ? input.bodyWeightKg : undefined,
    })
    const sets = prescription.reps.map((amount) => {
      const set: LoggedSet = { kind: 'work', done: false }
      if (prescription.weightKg !== undefined) {
        set.weightKg = prescription.weightKg
      }
      if (timed) {
        set.durationSec = amount
      } else {
        set.reps = amount
      }
      return set
    })
    const reason = { ...prescription.reason, params: { ...prescription.reason.params } }
    if (prescription.stalledFor !== undefined) {
      reason.params.stalledFor = prescription.stalledFor
    }
    const snapshot: NonNullable<LoggedExercise['prescription']> = {
      reps: prescription.reps,
      reason,
    }
    if (prescription.weightKg !== undefined) {
      snapshot.weightKg = prescription.weightKg
    }
    const logged: LoggedExercise = {
      exerciseId: slot.exerciseId,
      slotId: slot.id,
      range: slot.range,
      prescription: snapshot,
      sets,
    }
    if (tier) {
      logged.tier = tier
    }
    if (prescription.targetRir !== undefined) {
      logged.targetRir = prescription.targetRir
    }
    if (slot.tempo) {
      logged.tempo = slot.tempo
    }
    return { slot, prescription, logged }
  })
}

/**
 * Rough length of a session in minutes (docs/03 §4.5). The rests are only an
 * assumption for this estimate; the app does not time them.
 */
export function estimateSessionMinutes(
  template: Pick<WorkoutTemplate, 'slots'>,
  exercises: Map<string, Exercise>,
): number {
  const { sessionTime } = ENGINE
  let seconds = template.slots.length > 0 ? sessionTime.warmupSec : 0
  for (const slot of template.slots) {
    const tier = slot.tier ?? exercises.get(slot.exerciseId)?.tier ?? 'accessory'
    seconds += slot.sets * (sessionTime.setWorkSec + sessionTime.restSec[tier])
    seconds += sessionTime.changeoverSec
  }
  return Math.round(seconds / 300) * 5
}
