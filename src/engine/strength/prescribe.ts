import type { Day, Doc, LoggedExercise, LoggedSet, WorkoutLog } from '@/domain'
import { ENGINE } from '../config'
import { dayToUtcMs } from '../dates'
import { sortLogs } from './history'

export type Reason = NonNullable<LoggedExercise['prescription']>['reason']

export type ReasonCode =
  | 'CALIBRATE'
  | 'FIXED'
  | 'DELOAD'
  | 'RETURN_FROM_BREAK'
  | 'BLOCK_START'
  | 'RANGE_CHANGE'
  | 'HOLD_BELOW_RANGE'
  | 'REDUCE'
  | 'HOLD_MIXED_WEIGHT'
  | 'ADD_WEIGHT'
  | 'ADD_WEIGHT_FAST'
  | 'EXTEND_REPS'
  | 'HOLD_HARD'
  | 'ADD_REPS'
  | 'ADD_REPS_FAST'
  | 'READINESS_3'
  | 'READINESS_2'

/** One exercise as logged in one finished workout. */
export type ExerciseEntry = {
  logId: string
  date: Day
  /** Done work sets that have reps (or a duration), in order. */
  sets: LoggedSet[]
  /** Work sets the workout listed, done or not. */
  plannedSets: number
  rir?: number
  targetRir?: number
  range?: [number, number]
  isDeload: boolean
  readinessScore?: number
  prescription?: LoggedExercise['prescription']
}

export type PrescribeInput = {
  /** The exercise in finished workouts, oldest first (see `exerciseEntries`). */
  history: ExerciseEntry[]
  /** The day of the workout being prescribed; later entries are ignored. */
  today: Day
  sets: number
  /** Reps, or seconds for timed work. */
  range: [number, number]
  targetRir: number
  week: { index: number; isDeload: boolean; blockStart?: Day }
  /** Load step of the exercise, in kilograms. */
  increment: number
  timed?: boolean
  /** Fixed work is repeated, never progressed (docs/03-silnik-treningowy.md §5.6). */
  fixed?: boolean
  /** Body mass carried on top of the recorded weight, when it is known. */
  offsetKg?: number
}

export type Prescription = {
  weightKg?: number
  /** Target reps (seconds for timed work) of each set. */
  reps: number[]
  targetRir?: number
  reason: Reason
  /** The performance the numbers were derived from. */
  reference?: { date: Day; weightKg?: number; reps: number[] }
  /** The weight before a readiness adjustment. */
  baseWeightKg?: number
  /** Reference performances in a row without progress, once that is a stagnation. */
  stalledFor?: number
}

const { progression: P } = ENGINE
const DAY_MS = 86_400_000

function amountOf(set: LoggedSet, timed: boolean): number | undefined {
  return timed ? set.durationSec : set.reps
}

/**
 * The exercise in every finished workout, oldest first by training date.
 * Warm-up and drop sets do not count towards progression.
 */
export function exerciseEntries(
  logs: Doc<WorkoutLog>[],
  exerciseId: string,
  timed = false,
): ExerciseEntry[] {
  const entries: ExerciseEntry[] = []
  for (const log of sortLogs(logs)) {
    if (log.data.status !== 'done') {
      continue
    }
    for (const exercise of log.data.exercises) {
      if (exercise.exerciseId !== exerciseId) {
        continue
      }
      const work = exercise.sets.filter((set) => set.kind === 'work')
      const sets = work.filter((set) => set.done && amountOf(set, timed) !== undefined)
      if (sets.length === 0) {
        continue
      }
      entries.push({
        logId: log.id,
        date: log.data.date,
        sets,
        plannedSets: work.length,
        rir: exercise.rir,
        targetRir: exercise.targetRir,
        range: exercise.range,
        isDeload: log.data.context?.isDeload === true,
        readinessScore: log.data.context?.readinessScore,
        prescription: exercise.prescription,
      })
    }
  }
  return entries
}

function roundKg(value: number): number {
  return Math.round(value * 1000) / 1000
}

/** Snaps a weight to the exercise's load steps. */
export function toGrid(weightKg: number, increment: number, mode: 'nearest' | 'down'): number {
  if (!(increment > 0)) {
    return roundKg(weightKg)
  }
  const steps =
    mode === 'down'
      ? Math.floor(weightKg / increment + P.epsilon)
      : Math.round(weightKg / increment)
  return roundKg(steps * increment)
}

/** The weight most work sets were done with; the heavier one on a tie. */
export function workingWeight(sets: LoggedSet[]): number | undefined {
  const counts = new Map<number, number>()
  for (const set of sets) {
    if (set.weightKg !== undefined) {
      counts.set(set.weightKg, (counts.get(set.weightKg) ?? 0) + 1)
    }
  }
  let best: number | undefined
  let bestCount = 0
  for (const [weight, count] of counts) {
    if (count > bestCount || (count === bestCount && best !== undefined && weight > best)) {
      best = weight
      bestCount = count
    }
  }
  return best
}

type Context = { low: number; timed: boolean; offsetKg: number | undefined; targetRir: number }

type Evaluated = {
  /** Working weight as recorded; absent when there is nothing to calculate with. */
  weightKg?: number
  /** Reps of each set, expressed at the working weight. */
  amounts: number[]
  /** Reps as they were done. */
  performed: number[]
  /** Some set fell short of the range. */
  below: boolean
  /** Some sets were done lighter than the working weight, with reps in range. */
  lighter: boolean
  /** Best estimated max over the sets, on the total load. */
  e1rm?: number
  givenRir?: number
}

function evaluate(entry: ExerciseEntry, context: Context): Evaluated {
  const { timed, offsetKg } = context
  const offset = offsetKg ?? 0
  const recorded = (set: LoggedSet) => set.weightKg ?? (offsetKg !== undefined ? 0 : undefined)
  const working =
    workingWeight(entry.sets) ?? (offsetKg !== undefined && entry.sets.length > 0 ? 0 : undefined)
  const setRirs = entry.sets.flatMap((set) => (set.rir === undefined ? [] : [set.rir]))
  const givenRir =
    entry.rir ??
    (setRirs.length > 0 ? setRirs.reduce((sum, rir) => sum + rir, 0) / setRirs.length : undefined)
  const result: Evaluated = {
    weightKg: working,
    amounts: [],
    performed: [],
    below: false,
    lighter: false,
    givenRir,
  }
  for (const set of entry.sets) {
    const amount = amountOf(set, timed)
    if (amount === undefined) {
      continue
    }
    result.performed.push(amount)
    const weight = recorded(set)
    let atWorking = amount
    // A heavier set is judged by what it is worth at the working weight,
    // a lighter one by its own reps.
    let judged = amount
    if (!timed && working !== undefined && weight !== undefined && weight !== working) {
      const total = weight + offset
      const workingTotal = working + offset
      if (total > 0 && workingTotal > 0) {
        const equivalent = Math.floor(
          P.e1rmDivisor * ((total * (1 + amount / P.e1rmDivisor)) / workingTotal - 1) + P.epsilon,
        )
        if (weight > working) {
          atWorking = Math.max(amount, equivalent)
          judged = atWorking
        } else if (amount >= context.low) {
          result.lighter = true
          atWorking = Math.max(0, Math.min(amount, equivalent))
        }
      }
    }
    if (judged < context.low) {
      result.below = true
    }
    result.amounts.push(atWorking)
    if (!timed && weight !== undefined && weight + offset > 0) {
      const rir = set.rir ?? entry.rir ?? entry.targetRir ?? context.targetRir
      const e1rm = (weight + offset) * (1 + (amount + rir) / P.e1rmDivisor)
      result.e1rm = Math.max(result.e1rm ?? 0, e1rm)
    }
  }
  return result
}

/** True when a session reduced for low readiness still reached the base weight. */
function metBaseTarget(entry: ExerciseEntry): boolean {
  const base = entry.prescription?.baseWeightKg
  return base !== undefined && entry.sets.every((set) => (set.weightKg ?? 0) >= base)
}

/** Whether a performance can serve as the reference (docs/03 §5.2). */
export function qualifies(entry: ExerciseEntry): boolean {
  if (entry.isDeload) {
    return false
  }
  if (entry.sets.length * 2 < entry.plannedSets) {
    return false
  }
  if ((entry.readinessScore ?? 5) <= 2 && !metBaseTarget(entry)) {
    return false
  }
  return true
}

/**
 * How many reference performances in a row brought no progress. The measure
 * is the average estimated max of the work sets without RIR, so only what was
 * actually lifted counts; without weights it is the average reps or seconds.
 * Only sessions the engine prescribed are judged: journal entries from before
 * programming followed someone else's plan.
 */
export function stalledStreak(
  history: ExerciseEntry[],
  options: { timed?: boolean; offsetKg?: number } = {},
): number {
  const timed = options.timed === true
  const offset = options.offsetKg ?? 0
  const measure = (entry: ExerciseEntry) => {
    let weighted = 0
    let plain = 0
    let weightedCount = 0
    let count = 0
    for (const set of entry.sets) {
      const amount = amountOf(set, timed)
      if (amount === undefined) {
        continue
      }
      count += 1
      plain += amount
      const total = (set.weightKg ?? 0) + offset
      if (!timed && set.weightKg !== undefined && total > 0) {
        weightedCount += 1
        weighted += total * (1 + amount / P.e1rmDivisor)
      }
    }
    if (count === 0) {
      return undefined
    }
    return weightedCount === count
      ? { kind: 'e1rm', value: weighted / count }
      : { kind: 'amount', value: plain / count }
  }
  let streak = 0
  let previous: ReturnType<typeof measure>
  for (const entry of history) {
    if (!qualifies(entry) || entry.prescription === undefined) {
      continue
    }
    const current = measure(entry)
    if (!current) {
      continue
    }
    if (previous && previous.kind === current.kind && current.value <= previous.value + P.epsilon) {
      streak += 1
    } else {
      streak = 0
    }
    previous = current
  }
  return streak
}

/**
 * Works out the next prescription for one exercise from its history, following
 * the decision table in docs/03-silnik-treningowy.md §5.3. The first matching
 * rule wins. Nothing is stored: the same history always gives the same result.
 */
export function prescribe(input: PrescribeInput): Prescription {
  const [low, high] = input.range
  const timed = input.timed === true
  const step = timed ? P.timeStepSec : 1
  const { increment, targetRir, sets } = input
  const offset = input.offsetKg ?? 0
  const history = input.history.filter((entry) => entry.date <= input.today)
  const last = history.at(-1)

  const fill = (amount: number, count = sets) => Array.from({ length: count }, () => amount)
  const pad = (targets: number[]) => {
    if (targets.length >= sets) {
      return targets.slice(0, sets)
    }
    const lowest = targets.length > 0 ? Math.min(...targets) : low
    return [...targets, ...fill(lowest, sets - targets.length)]
  }
  const middle = () => {
    const mid = Math.floor((low + high) / 2 + P.epsilon)
    return timed ? Math.round(mid / step) * step : mid
  }
  const shown = (weight: number | undefined) =>
    weight === undefined || (input.offsetKg !== undefined && weight === 0) ? undefined : weight

  if (input.fixed) {
    if (!last) {
      return { reps: fill(low), reason: { code: 'FIXED', params: {} } }
    }
    const done = evaluate(last, { low, timed, offsetKg: input.offsetKg, targetRir })
    const repeated = done.performed.length > 0 ? done.performed : [low]
    const targets = repeated.slice(0, sets)
    while (targets.length < sets) {
      targets.push(repeated.at(-1) ?? low)
    }
    return {
      weightKg: shown(done.weightKg),
      reps: targets,
      reason: { code: 'FIXED', params: {} },
      reference: { date: last.date, weightKg: shown(done.weightKg), reps: done.performed },
    }
  }

  if (!last) {
    return {
      reps: fill(middle()),
      targetRir,
      reason: { code: 'CALIBRATE', params: { reps: middle(), rir: targetRir } },
    }
  }

  const qualifying = history.filter(qualifies)
  const reference = qualifying.at(-1) ?? last
  const previous = qualifying.length >= 2 ? qualifying.at(-2) : undefined
  const context: Context = { low, timed, offsetKg: input.offsetKg, targetRir }
  const done = evaluate(reference, context)
  const weight = done.weightKg
  const e1rm = done.e1rm
  const canForecast = !timed && weight !== undefined && e1rm !== undefined
  const forecast = (atWeight: number, rir: number) =>
    Math.floor(P.e1rmDivisor * ((e1rm ?? 0) / (atWeight + offset) - 1) + P.epsilon) - rir
  const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)

  const stalled = stalledStreak(history, { timed, offsetKg: input.offsetKg })
  const result = (
    code: ReasonCode,
    nextWeight: number | undefined,
    reps: number[],
    params: Reason['params'] = {},
  ): Prescription => {
    const lastWeight = shown(weight)
    const reason: Reason = {
      code,
      params: {
        ...(lastWeight === undefined ? {} : { lastWeightKg: lastWeight }),
        lastReps: done.performed.join(', '),
        ...params,
      },
    }
    const prescription: Prescription = {
      weightKg: shown(nextWeight),
      reps,
      targetRir,
      reason,
      reference: { date: reference.date, weightKg: lastWeight, reps: done.performed },
    }
    if (stalled >= P.stagnationAfter) {
      prescription.stalledFor = stalled
    }
    return prescription
  }

  // 2. Deload week: lighter, fewer sets, bottom of the range.
  if (input.week.isDeload) {
    const { weightFactor, setsFactor } = ENGINE.block.deload
    const count = Math.max(1, Math.ceil(sets * setsFactor - P.epsilon))
    return result(
      'DELOAD',
      weight === undefined ? undefined : toGrid(weight * weightFactor, increment, 'nearest'),
      fill(low, count),
    )
  }

  // 3. Back after a break.
  const daysSince = Math.round((dayToUtcMs(input.today) - dayToUtcMs(last.date)) / DAY_MS)
  if (daysSince > P.referenceWindowDays) {
    const weeks = Math.floor(daysSince / 7)
    const pct = Math.min(
      P.returnMaxPct,
      Math.max(0, weeks - P.returnFreeWeeks) * P.returnPctPerWeek,
    )
    return result(
      'RETURN_FROM_BREAK',
      weight === undefined ? undefined : toGrid(weight * (1 - pct / 100), increment, 'nearest'),
      fill(Math.min(high, low + step)),
      { weeks, pct },
    )
  }

  // 4. First week of a block: same weight, more in reserve.
  const { blockStart } = input.week
  if (input.week.index === 1 && blockStart !== undefined && reference.date < blockStart) {
    if (!canForecast) {
      return result('BLOCK_START', weight, pad(done.amounts.map((amount) => Math.max(amount, low))))
    }
    let nextWeight = weight
    let reps = forecast(nextWeight, targetRir)
    for (let guard = 0; guard < 40 && reps < low; guard += 1) {
      const lighter = roundKg(nextWeight - increment)
      if (!(increment > 0) || lighter + offset <= 0 || (input.offsetKg === undefined && lighter <= 0)) {
        break
      }
      const lighterReps = forecast(lighter, targetRir)
      // A step so big that the lighter weight lands above the range: keep
      // whichever of the two is closer to it.
      if (lighterReps > high && lighterReps - high > low - reps) {
        break
      }
      nextWeight = lighter
      reps = lighterReps
    }
    return result('BLOCK_START', nextWeight, fill(clamp(reps, low, high)), {
      deltaKg: roundKg(nextWeight - weight),
      rir: targetRir,
    })
  }

  // 5. The slot's rep range changed since the reference.
  const [oldLow, oldHigh] = reference.range ?? input.range
  if (oldLow !== low || oldHigh !== high) {
    if (!canForecast) {
      return result('RANGE_CHANGE', weight, fill(low))
    }
    const target = (low + high) / 2
    const computed =
      toGrid(e1rm / (1 + (target + targetRir) / P.e1rmDivisor) - offset, increment, 'down')
    const nextWeight = computed + offset > 0 && (input.offsetKg !== undefined || computed > 0) ? computed : weight
    return result('RANGE_CHANGE', nextWeight, fill(clamp(forecast(nextWeight, targetRir), low, high)))
  }

  // 6. Below the range: one more try, then take weight off.
  if (done.below) {
    const again = previous !== undefined && evaluate(previous, context).below
    if (again && !timed && weight !== undefined && weight > 0) {
      let reduced = toGrid(weight * (1 - P.reducePct / 100), increment, 'down')
      if (reduced >= weight) {
        reduced = roundKg(weight - increment)
      }
      if (reduced > 0) {
        return result('REDUCE', reduced, fill(clamp(middle(), low, high)), { pct: P.reducePct })
      }
    }
    return result('HOLD_BELOW_RANGE', weight, fill(low))
  }

  // 6c. Some sets were done lighter: first get every set to the working weight.
  if (done.lighter) {
    return result('HOLD_MIXED_WEIGHT', weight, fill(low))
  }

  const refTarget = reference.targetRir ?? targetRir
  const fast = done.givenRir !== undefined && done.givenRir >= refTarget + P.fastRirMargin
  const hard = done.givenRir !== undefined && done.givenRir <= refTarget - P.hardRirMargin

  // 7. Top of the range in every set: more weight, or more reps when the jump is too big.
  if (done.amounts.length > 0 && done.amounts.every((amount) => amount >= high)) {
    if (canForecast && increment > 0) {
      const afterWeight = (nextWeight: number) =>
        fill(clamp(forecast(nextWeight, targetRir), low, Math.max(low, high - step)))
      const twoSteps = roundKg(weight + 2 * increment)
      if (fast && forecast(twoSteps, targetRir) >= low) {
        return result('ADD_WEIGHT_FAST', twoSteps, afterWeight(twoSteps), {
          deltaKg: roundKg(2 * increment),
        })
      }
      const oneStep = roundKg(weight + increment)
      if (forecast(oneStep, targetRir) >= low) {
        return result('ADD_WEIGHT', oneStep, afterWeight(oneStep), { deltaKg: increment })
      }
    }
    const cap = high + P.extendSteps * step
    return result(
      'EXTEND_REPS',
      weight,
      pad(done.amounts.map((amount) => Math.max(amount, Math.min(amount + step, cap)))),
    )
  }

  // 8. Much harder than planned: repeat.
  if (hard) {
    return result('HOLD_HARD', weight, pad(done.amounts.map((amount) => Math.min(amount, high))))
  }

  // 9. Otherwise: one more rep in every set, up to the top of the range.
  const bonus = (fast ? 2 : 1) * step
  return result(
    fast ? 'ADD_REPS_FAST' : 'ADD_REPS',
    weight,
    pad(done.amounts.map((amount) => Math.min(amount + bonus, high))),
  )
}

/**
 * Calibration (docs/03 §5.4): after the first set of a new exercise, the
 * weight for the remaining sets. Only when that set landed outside the range.
 */
export function calibrationWeight(input: {
  weightKg: number
  reps: number
  range: [number, number]
  targetRir: number
  rir?: number
  increment: number
  offsetKg?: number
}): number | undefined {
  const [low, high] = input.range
  if (input.reps >= low && input.reps <= high) {
    return undefined
  }
  const offset = input.offsetKg ?? 0
  const total = input.weightKg + offset
  if (!(total > 0) || !(input.reps > 0)) {
    return undefined
  }
  const e1rm = total * (1 + (input.reps + (input.rir ?? input.targetRir)) / P.e1rmDivisor)
  const target = (low + high) / 2
  const weight = toGrid(
    e1rm / (1 + (target + input.targetRir) / P.e1rmDivisor) - offset,
    input.increment,
    'nearest',
  )
  if (weight === input.weightKg || (input.offsetKg === undefined && weight <= 0)) {
    return undefined
  }
  return weight
}

/**
 * Adjusts a prescription to how the user feels today (docs/03 §8.1). It
 * changes this session only: the next one is again computed from history.
 * Score 1 is not handled here; the caller prescribes a deload session instead.
 */
export function applyReadiness(
  prescription: Prescription,
  score: number,
  increment: number,
): Prescription {
  const { readiness } = ENGINE
  if (score >= 4 || prescription.targetRir === undefined) {
    return prescription
  }
  const targetRir = Math.min(prescription.targetRir + readiness.rirBonus, 10)
  const base = { baseCode: prescription.reason.code }
  if (score === 3) {
    const reference = prescription.reference
    const sameWeight = reference !== undefined && reference.weightKg === prescription.weightKg
    const reps = prescription.reps.map((target, index) => {
      const lastTime = sameWeight ? (reference.reps[index] ?? reference.reps.at(-1)) : undefined
      return lastTime === undefined ? target : Math.min(target, lastTime)
    })
    return { ...prescription, reps, targetRir, reason: { code: 'READINESS_3', params: base } }
  }
  const adjusted: Prescription = {
    ...prescription,
    targetRir,
    reps:
      prescription.reps.length >= readiness.lowMinSetsToCut
        ? prescription.reps.slice(0, -1)
        : prescription.reps,
    reason: { code: 'READINESS_2', params: base },
  }
  if (prescription.weightKg !== undefined) {
    adjusted.baseWeightKg = prescription.weightKg
    adjusted.weightKg = toGrid(
      prescription.weightKg * readiness.lowWeightFactor,
      increment,
      'nearest',
    )
  }
  return adjusted
}
