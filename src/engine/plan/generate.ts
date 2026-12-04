import { CATALOG_EXERCISES, type CatalogExercise } from '@/catalog'
import {
  MUSCLE_GROUPS,
  type Equipment,
  type Goal,
  type Level,
  type MuscleGroup,
  type SessionFocus,
  type Slot,
  type SlotRole,
  type Tier,
  type Weekday,
} from '@/domain'
import { ENGINE } from '../config'

/** The answers of the starting interview that shape the strength plan. */
export type PlanAnswers = {
  goal: Goal
  level: Level
  /** Strength training days; their number picks the split. */
  days: Weekday[]
  /** How long a session may take, in minutes. */
  sessionMinutes: number
  equipment: Equipment[]
  /** Up to three muscle groups that get more weekly sets. */
  priority: MuscleGroup[]
  runsPerWeek: number
}

export type GeneratedSlot = Omit<Slot, 'id'> & { role: SlotRole; tier: Tier }

export type GeneratedSession = {
  name: string
  focus: SessionFocus
  day: Weekday
  slots: GeneratedSlot[]
  /** Estimated length in minutes. */
  minutes: number
  /** Sets or exercises were taken out to fit the time limit. */
  trimmed: boolean
}

export type GeneratedPlan = {
  split: SplitKey
  sessions: GeneratedSession[]
  /** Weekly work sets per muscle group, a secondary muscle counting for half. */
  weeklySets: Record<MuscleGroup, number>
  /** The target the sets were balanced towards, per muscle group. */
  targets: Record<MuscleGroup, number>
  /** Share of the usual leg volume kept because of running. */
  legFactor: number
}

export type SplitKey = 'full_body' | 'upper_lower_full' | 'upper_lower' | 'upper_lower_ppl' | 'ppl'

type SlotSpec = { role: SlotRole; tier: Tier }
type SessionSpec = { name: string; focus: SessionFocus; slots: SlotSpec[] }

const main = (role: SlotRole): SlotSpec => ({ role, tier: 'main' })
const supp = (role: SlotRole): SlotSpec => ({ role, tier: 'supplementary' })
const acc = (role: SlotRole): SlotSpec => ({ role, tier: 'accessory' })

const UPPER_A = [
  main('push_horizontal'),
  supp('pull_horizontal'),
  supp('push_vertical'),
  supp('pull_vertical'),
  acc('iso_delts_side'),
  acc('iso_triceps'),
  acc('iso_biceps'),
]
const UPPER_B = [
  main('push_vertical'),
  supp('pull_vertical'),
  supp('push_horizontal'),
  supp('pull_horizontal'),
  acc('iso_delts_rear'),
  acc('iso_biceps'),
  acc('iso_triceps'),
]
const LOWER_A = [
  main('squat'),
  supp('hinge'),
  supp('squat'),
  acc('iso_hamstrings'),
  acc('iso_calves'),
  acc('iso_abs'),
]
const LOWER_B = [
  supp('iso_glutes'),
  supp('single_leg'),
  acc('iso_quads'),
  acc('iso_hamstrings'),
  acc('iso_calves'),
  acc('iso_abs'),
]
const FULL_A = [
  main('squat'),
  main('push_horizontal'),
  supp('pull_horizontal'),
  supp('push_vertical'),
  acc('iso_hamstrings'),
  acc('iso_biceps'),
  acc('iso_abs'),
]
const FULL_B = [
  main('hinge'),
  main('push_vertical'),
  supp('pull_vertical'),
  supp('squat'),
  supp('push_horizontal'),
  acc('iso_triceps'),
  acc('iso_abs'),
]
const FULL_C = [
  main('push_horizontal'),
  supp('pull_horizontal'),
  supp('single_leg'),
  supp('iso_glutes'),
  acc('iso_delts_side'),
  acc('iso_delts_rear'),
  acc('iso_abs'),
]
const PUSH = [
  main('push_horizontal'),
  supp('push_vertical'),
  supp('push_horizontal'),
  acc('iso_delts_side'),
  acc('iso_triceps'),
  acc('iso_triceps'),
]
const PULL = [
  main('pull_vertical'),
  supp('pull_horizontal'),
  supp('pull_vertical'),
  acc('iso_delts_rear'),
  acc('iso_biceps'),
  acc('iso_biceps'),
]
const LEGS = [
  main('squat'),
  supp('hinge'),
  supp('single_leg'),
  acc('iso_quads'),
  acc('iso_hamstrings'),
  acc('iso_calves'),
  acc('iso_abs'),
]

/** The split for each number of weekly sessions (docs/03 §4.1). */
const SPLITS: Record<number, { key: SplitKey; sessions: SessionSpec[] }> = {
  2: {
    key: 'full_body',
    sessions: [
      { name: 'Całe ciało A', focus: 'full', slots: FULL_A },
      { name: 'Całe ciało B', focus: 'full', slots: FULL_B },
    ],
  },
  3: {
    key: 'upper_lower_full',
    sessions: [
      { name: 'Góra', focus: 'upper', slots: UPPER_A },
      { name: 'Dół', focus: 'lower', slots: LOWER_A },
      { name: 'Całe ciało', focus: 'full', slots: FULL_C },
    ],
  },
  4: {
    key: 'upper_lower',
    sessions: [
      { name: 'Góra A', focus: 'upper', slots: UPPER_A },
      { name: 'Dół A', focus: 'lower', slots: LOWER_A },
      { name: 'Góra B', focus: 'upper', slots: UPPER_B },
      { name: 'Dół B', focus: 'lower', slots: LOWER_B },
    ],
  },
  5: {
    key: 'upper_lower_ppl',
    sessions: [
      { name: 'Góra', focus: 'upper', slots: UPPER_A },
      { name: 'Dół', focus: 'lower', slots: LOWER_A },
      { name: 'Push', focus: 'push', slots: PUSH },
      { name: 'Pull', focus: 'pull', slots: PULL },
      { name: 'Nogi', focus: 'legs', slots: LEGS },
    ],
  },
  6: {
    key: 'ppl',
    sessions: [
      { name: 'Push A', focus: 'push', slots: PUSH },
      { name: 'Pull A', focus: 'pull', slots: PULL },
      { name: 'Nogi A', focus: 'legs', slots: LEGS },
      { name: 'Push B', focus: 'push', slots: PUSH },
      { name: 'Pull B', focus: 'pull', slots: PULL },
      { name: 'Nogi B', focus: 'legs', slots: LEGS },
    ],
  },
}

/** When the equipment has nothing for a role, the next best thing for the same muscles. */
const FALLBACK: Partial<Record<SlotRole, SlotRole[]>> = {
  pull_vertical: ['pull_horizontal', 'iso_back'],
  pull_horizontal: ['pull_vertical', 'iso_back'],
  iso_delts_side: ['push_vertical'],
  iso_delts_rear: ['pull_horizontal'],
  iso_biceps: ['pull_vertical', 'pull_horizontal'],
  iso_triceps: ['push_horizontal'],
  iso_quads: ['single_leg', 'squat'],
  iso_hamstrings: ['hinge'],
  iso_glutes: ['hinge', 'single_leg'],
  iso_chest: ['push_horizontal'],
  iso_back: ['pull_horizontal'],
}

/** Whether the exercise can be done with what the user has. */
export function isAvailable(exercise: Pick<CatalogExercise, 'needs'>, equipment: Equipment[]): boolean {
  if (!exercise.needs || equipment.includes('gym')) {
    return true
  }
  return equipment.includes(exercise.needs)
}

type Working = {
  spec: SessionSpec
  day: Weekday
  slots: (GeneratedSlot & { exercise: CatalogExercise; base: number })[]
  trimmed: boolean
}

function sessionSeconds(slots: { sets: number; tier: Tier }[]): number {
  const { sessionTime } = ENGINE
  let seconds = slots.length > 0 ? sessionTime.warmupSec : 0
  for (const slot of slots) {
    seconds += slot.sets * (sessionTime.setWorkSec + sessionTime.restSec[slot.tier])
    seconds += sessionTime.changeoverSec
  }
  return seconds
}

function weeklySetsOf(sessions: Working[]): Record<MuscleGroup, number> {
  const totals = Object.fromEntries(MUSCLE_GROUPS.map((muscle) => [muscle, 0])) as Record<
    MuscleGroup,
    number
  >
  for (const session of sessions) {
    for (const slot of session.slots) {
      const { primary, secondary } = slot.exercise
      if (primary) {
        totals[primary] += slot.sets
      }
      for (const muscle of secondary) {
        totals[muscle] += slot.sets * ENGINE.generator.secondaryShare
      }
    }
  }
  return totals
}

/**
 * Builds a week of strength sessions from the interview: the split from the
 * number of days, an exercise for every slot from what the equipment allows,
 * sets balanced towards the weekly volume for the level, less leg work for
 * runners, and everything trimmed to the session length. Pure and repeatable:
 * the same answers always give the same plan (docs/03-silnik-treningowy.md §4).
 */
export function generatePlan(answers: PlanAnswers): GeneratedPlan {
  const config = ENGINE.generator
  const days = [...new Set(answers.days)]
  const count = Math.min(Math.max(days.length, config.minDays), config.maxDays)
  const split = SPLITS[count] ?? SPLITS[4]
  if (!split) {
    throw new Error('No split for this number of days')
  }
  const priority = new Set(answers.priority)
  const ranges = config.ranges[answers.goal]
  const highRep = new Set<SlotRole>(config.highRepRoles)

  // Exercises: the first one the equipment allows, the next one each time the
  // role comes up again in the week, and never the same one twice in a session.
  // Main lifts choose first, so the best exercise of a role goes where it leads.
  const used = new Map<SlotRole, number>()
  const candidatesFor = (role: SlotRole) =>
    CATALOG_EXERCISES.filter(
      (exercise) => exercise.role === role && isAvailable(exercise, answers.equipment),
    )
  const pick = (role: SlotRole, taken: Set<string>): CatalogExercise | undefined => {
    for (const option of [role, ...(FALLBACK[role] ?? [])]) {
      const candidates = candidatesFor(option)
      const start = used.get(option) ?? 0
      for (let offset = 0; offset < candidates.length; offset += 1) {
        const exercise = candidates[(start + offset) % candidates.length]
        if (exercise && !taken.has(exercise.id)) {
          used.set(option, start + offset + 1)
          return exercise
        }
      }
    }
    return undefined
  }

  const baseSets = config.baseSets[answers.level]
  const chosen = split.sessions.map((spec) => ({
    taken: new Set<string>(),
    exercises: spec.slots.map(() => undefined as CatalogExercise | undefined),
  }))
  for (const mainPass of [true, false]) {
    split.sessions.forEach((spec, sessionIndex) => {
      const session = chosen[sessionIndex]
      spec.slots.forEach((slot, slotIndex) => {
        if (!session || (slot.tier === 'main') !== mainPass) {
          return
        }
        const exercise = pick(slot.role, session.taken)
        if (exercise) {
          session.taken.add(exercise.id)
          session.exercises[slotIndex] = exercise
        }
      })
    })
  }

  const sessions: Working[] = split.sessions.map((spec, index) => {
    const slots: Working['slots'] = []
    spec.slots.forEach(({ role, tier }, slotIndex) => {
      const exercise = chosen[index]?.exercises[slotIndex]
      if (!exercise) {
        return
      }
      // Only a true main lift is worth the heavy range of a main slot.
      const rangeTier: Tier = tier === 'main' && exercise.tier !== 'main' ? 'supplementary' : tier
      const range =
        exercise.measure === 'time'
          ? config.timedRange
          : highRep.has(exercise.role)
            ? config.highRepRange
            : ranges[rangeTier]
      const sets = baseSets[tier]
      slots.push({
        exerciseId: exercise.id,
        role,
        tier,
        sets,
        range: [range[0], range[1]],
        exercise,
        base: sets,
      })
    })
    return { spec, day: days[index % days.length] ?? 1, slots, trimmed: false }
  })

  // Weekly volume: add a set at a time to the muscles that are short of the
  // target for the level, on accessory and supplementary work first. Sets come
  // off only above the weekly maximum, or from the legs of someone who runs.
  const volume = config.volume[answers.level]
  const legFactor =
    config.legFactorByRuns.find((step) => answers.runsPerWeek <= step.upToRuns)?.factor ?? 1
  const legs = new Set<MuscleGroup>(config.legMuscles)
  const usual = answers.goal === 'fitness' ? Math.round((volume.min + volume.start) / 2) : volume.start
  const targets = Object.fromEntries(
    MUSCLE_GROUPS.map((muscle) => {
      const wanted = priority.has(muscle) ? volume.priority : usual
      const scaled = legs.has(muscle) ? Math.max(volume.min, Math.round(wanted * legFactor)) : wanted
      return [muscle, scaled]
    }),
  ) as Record<MuscleGroup, number>

  const TIER_ORDER: Record<Tier, number> = { accessory: 0, supplementary: 1, main: 2 }
  const slotsFor = (muscle: MuscleGroup) =>
    sessions.flatMap((session) => session.slots.filter((slot) => slot.exercise.primary === muscle))
  const order = [...answers.priority, ...MUSCLE_GROUPS.filter((muscle) => !priority.has(muscle))]
  for (const muscle of order) {
    const isPriority = priority.has(muscle)
    const reach = isPriority ? config.addPrioritySets : config.addSets
    for (let guard = 0; guard < 40; guard += 1) {
      const total = weeklySetsOf(sessions)[muscle]
      const target = targets[muscle]
      const own = slotsFor(muscle)
      const tooMany = total > volume.max || (legFactor < 1 && legs.has(muscle) && total - 1 >= target)
      if (total + 1 <= target) {
        const slot = own
          .filter(
            (item) =>
              item.sets < Math.min(config.maxSets[item.tier], item.base + reach) &&
              (isPriority || item.tier !== 'main'),
          )
          .sort((a, b) => a.sets - b.sets || TIER_ORDER[a.tier] - TIER_ORDER[b.tier])[0]
        if (!slot) {
          break
        }
        slot.sets += 1
      } else if (tooMany) {
        const slot = own
          .filter((item) => item.tier !== 'main' && item.sets > config.minSets)
          .sort((a, b) => TIER_ORDER[a.tier] - TIER_ORDER[b.tier] || b.sets - a.sets)[0]
        if (!slot) {
          break
        }
        slot.sets -= 1
      } else {
        break
      }
    }
  }

  // Session length: sets and then whole exercises come off from the end of the
  // session; priority muscles and the main lift are touched last.
  const limit = answers.sessionMinutes * 60
  const spared = (slot: Working['slots'][number]) =>
    slot.exercise.primary !== undefined && priority.has(slot.exercise.primary)
  for (const session of sessions) {
    const fromEnd = () => [...session.slots].reverse()
    const lower = (match: (slot: Working['slots'][number]) => boolean, floor: number) => {
      const slot = fromEnd().find((item) => match(item) && item.sets > floor)
      if (slot) {
        slot.sets -= 1
      }
      return slot !== undefined
    }
    const drop = (match: (slot: Working['slots'][number]) => boolean, keep: number) => {
      const slot = session.slots.length > keep ? fromEnd().find(match) : undefined
      if (slot) {
        session.slots.splice(session.slots.indexOf(slot), 1)
      }
      return slot !== undefined
    }
    const steps: (() => boolean)[] = [
      () => lower((slot) => slot.tier === 'accessory' && !spared(slot), config.minSets),
      () => lower((slot) => slot.tier !== 'accessory', 3),
      () => drop((slot) => slot.tier === 'accessory' && !spared(slot), 4),
      () => lower((slot) => slot.tier === 'supplementary', config.minSets),
      () => drop((slot) => slot.tier === 'accessory', 3),
      () => drop((slot) => slot.tier === 'supplementary', 3),
      () => lower(() => true, config.minSets),
    ]
    for (let guard = 0; guard < 80 && sessionSeconds(session.slots) > limit; guard += 1) {
      if (!steps.some((step) => step())) {
        break
      }
      session.trimmed = true
    }
  }

  return {
    split: split.key,
    sessions: sessions.map((session) => ({
      name: session.spec.name,
      focus: session.spec.focus,
      day: session.day,
      slots: session.slots.map(({ exercise: _exercise, base: _base, ...slot }) => slot),
      minutes: Math.round(sessionSeconds(session.slots) / 300) * 5,
      trimmed: session.trimmed,
    })),
    weeklySets: weeklySetsOf(sessions),
    targets,
    legFactor,
  }
}
