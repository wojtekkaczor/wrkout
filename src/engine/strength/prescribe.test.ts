import { describe, expect, it } from 'vitest'
import type { Doc, LoggedSet, WorkoutLog } from '@/domain'
import {
  applyReadiness,
  calibrationWeight,
  exerciseEntries,
  prescribe,
  stalledStreak,
  toGrid,
  workingWeight,
  type ExerciseEntry,
  type PrescribeInput,
} from './prescribe'
import { targetRir } from './rir'

const set = (weightKg: number | undefined, reps: number): LoggedSet => {
  const result: LoggedSet = { kind: 'work', done: true, reps }
  if (weightKg !== undefined) {
    result.weightKg = weightKg
  }
  return result
}

function entry(
  date: string,
  weightKg: number | undefined,
  reps: number[],
  extra: Partial<ExerciseEntry> = {},
): ExerciseEntry {
  return {
    logId: `log-${date}`,
    date,
    sets: reps.map((count) => set(weightKg, count)),
    plannedSets: reps.length,
    isDeload: false,
    ...extra,
  }
}

/** Bench press from the worked example: 3 sets of 6–10, 2.5 kg steps. */
function bench(overrides: Partial<PrescribeInput>): PrescribeInput {
  return {
    history: [],
    today: '2026-01-12',
    sets: 3,
    range: [6, 10],
    targetRir: 2,
    week: { index: 2, isDeload: false, blockStart: '2026-01-05' },
    increment: 2.5,
    ...overrides,
  }
}

describe('target RIR over a block', () => {
  const week = (index: number, workWeeks = 4) => ({
    index,
    workWeeks,
    isDeload: index === workWeeks + 1,
  })
  const schedule = (input: Omit<Parameters<typeof targetRir>[0], 'week'>, workWeeks = 4) =>
    Array.from({ length: workWeeks + 1 }, (_, index) =>
      targetRir({ ...input, week: week(index + 1, workWeeks) }),
    )

  it('follows the table for compound and isolation work', () => {
    expect(schedule({ tier: 'main', level: 'intermediate' })).toEqual([3, 2, 2, 1, 4])
    expect(schedule({ tier: 'supplementary', level: 'advanced' })).toEqual([3, 2, 2, 1, 4])
    expect(schedule({ tier: 'accessory', level: 'intermediate' })).toEqual([2, 1, 1, 0, 4])
  })

  it('keeps beginners further from failure', () => {
    expect(schedule({ tier: 'main', level: 'beginner' })).toEqual([3, 3, 2, 2, 4])
    expect(schedule({ tier: 'accessory', level: 'beginner' })).toEqual([2, 2, 1, 1, 4])
  })

  it('ends on the slot target and starts two higher, at most 4', () => {
    expect(schedule({ tier: 'main', level: 'intermediate', slotRir: 1 })).toEqual([3, 2, 2, 1, 4])
    expect(schedule({ tier: 'accessory', level: 'intermediate', slotRir: 3 })).toEqual([
      4, 4, 3, 3, 4,
    ])
  })

  it('works for other block lengths', () => {
    expect(schedule({ tier: 'main', level: 'intermediate' }, 3)).toEqual([3, 2, 1, 4])
    expect(schedule({ tier: 'main', level: 'intermediate' }, 6)).toEqual([3, 3, 2, 2, 1, 1, 4])
  })
})

describe('S1: the worked example', () => {
  it('adds a rep per set while there is room in the range', () => {
    const week2 = prescribe(
      bench({ history: [entry('2026-01-05', 80, [8, 8, 7], { targetRir: 3 })] }),
    )
    expect(week2).toMatchObject({ weightKg: 80, reps: [9, 9, 8], reason: { code: 'ADD_REPS' } })

    const week3 = prescribe(
      bench({
        today: '2026-01-19',
        week: { index: 3, isDeload: false, blockStart: '2026-01-05' },
        history: [
          entry('2026-01-05', 80, [8, 8, 7], { targetRir: 3 }),
          entry('2026-01-12', 80, [9, 9, 9], { targetRir: 2 }),
        ],
      }),
    )
    expect(week3).toMatchObject({ weightKg: 80, reps: [10, 10, 10], reason: { code: 'ADD_REPS' } })
  })

  it('adds weight once every set is at the top of the range', () => {
    const week4 = prescribe(
      bench({
        today: '2026-01-26',
        targetRir: 1,
        week: { index: 4, isDeload: false, blockStart: '2026-01-05' },
        history: [entry('2026-01-19', 80, [10, 10, 10], { targetRir: 2 })],
      }),
    )
    expect(week4).toMatchObject({
      weightKg: 82.5,
      reps: [9, 9, 9],
      targetRir: 1,
      reason: { code: 'ADD_WEIGHT', params: { deltaKg: 2.5, lastWeightKg: 80 } },
    })
  })

  it('deloads with less weight, half the sets and the bottom of the range', () => {
    const deload = prescribe(
      bench({
        today: '2026-02-02',
        targetRir: 4,
        week: { index: 5, isDeload: true, blockStart: '2026-01-05' },
        history: [entry('2026-01-26', 82.5, [9, 8, 8], { targetRir: 1 })],
      }),
    )
    expect(deload).toMatchObject({ weightKg: 75, reps: [6, 6], reason: { code: 'DELOAD' } })
  })

  it('starts the next block on the same weight with more in reserve', () => {
    const next = prescribe(
      bench({
        today: '2026-02-09',
        targetRir: 3,
        week: { index: 1, isDeload: false, blockStart: '2026-02-09' },
        history: [
          entry('2026-01-26', 82.5, [9, 8, 8], { targetRir: 1 }),
          entry('2026-02-02', 75, [6, 6], { targetRir: 4, isDeload: true }),
        ],
      }),
    )
    expect(next).toMatchObject({
      weightKg: 82.5,
      reps: [7, 7, 7],
      reason: { code: 'BLOCK_START', params: { deltaKg: 0 } },
    })
  })

  it('takes weight off at a block start when the forecast falls below the range', () => {
    // 90 × 5 with 1 in reserve; the block starts at 3 in reserve.
    const next = prescribe({
      history: [entry('2026-02-03', 90, [5, 5, 5, 5], { rir: 1 })],
      today: '2026-02-09',
      sets: 4,
      range: [5, 5],
      targetRir: 3,
      week: { index: 1, isDeload: false, blockStart: '2026-02-09' },
      increment: 2.5,
    })
    expect(next).toMatchObject({
      weightKg: 85,
      reps: [5, 5, 5, 5],
      reason: { code: 'BLOCK_START', params: { deltaKg: -5 } },
    })
  })

  it('keeps the weight when one step down would make it far too easy', () => {
    // A machine with 5 kg steps: 20 kg would leave about 18 reps for a target of 10.
    const next = prescribe({
      history: [entry('2026-02-03', 25, [10, 10, 10, 10], { rir: 1 })],
      today: '2026-02-09',
      sets: 4,
      range: [10, 10],
      targetRir: 3,
      week: { index: 1, isDeload: false, blockStart: '2026-02-09' },
      increment: 5,
    })
    expect(next).toMatchObject({
      weightKg: 25,
      reps: [10, 10, 10, 10],
      reason: { code: 'BLOCK_START', params: { deltaKg: 0 } },
    })
  })

  it('goes on with the usual rules once the exercise was done in the new block', () => {
    const later = prescribe(
      bench({
        today: '2026-02-12',
        targetRir: 3,
        week: { index: 1, isDeload: false, blockStart: '2026-02-09' },
        history: [entry('2026-02-09', 82.5, [7, 7, 7], { targetRir: 3 })],
      }),
    )
    expect(later.reason.code).toBe('ADD_REPS')
  })
})

describe('S2: calibration', () => {
  it('asks for a weight when the exercise has no history', () => {
    const first = prescribe(bench({ range: [8, 12], history: [] }))
    expect(first.weightKg).toBeUndefined()
    expect(first.reps).toEqual([10, 10, 10])
    expect(first.reason).toEqual({ code: 'CALIBRATE', params: { reps: 10, rir: 2 } })
  })

  it('suggests a heavier weight after a first set above the range', () => {
    expect(
      calibrationWeight({
        weightKg: 60,
        reps: 15,
        range: [8, 12],
        targetRir: 2,
        rir: 2,
        increment: 2.5,
      }),
    ).toBe(67.5)
  })

  it('stays quiet when the first set landed in the range', () => {
    expect(
      calibrationWeight({ weightKg: 60, reps: 11, range: [8, 12], targetRir: 2, increment: 2.5 }),
    ).toBeUndefined()
  })
})

describe('S3: a load step that is too big', () => {
  it('extends the reps instead of adding weight', () => {
    const next = prescribe(
      bench({
        range: [12, 20],
        targetRir: 1,
        increment: 2,
        history: [entry('2026-01-05', 8, [20, 20, 20], { targetRir: 1 })],
      }),
    )
    expect(next).toMatchObject({ weightKg: 8, reps: [21, 21, 21], reason: { code: 'EXTEND_REPS' } })
  })

  it('adds weight after all once the extra reps make the step fit', () => {
    const next = prescribe(
      bench({
        range: [12, 20],
        targetRir: 1,
        increment: 2,
        history: [entry('2026-01-05', 8, [25, 25, 24], { targetRir: 1 })],
      }),
    )
    expect(next).toMatchObject({ weightKg: 10, reps: [13, 13, 13], reason: { code: 'ADD_WEIGHT' } })
  })

  it('stops extending five reps above the range', () => {
    const next = prescribe(
      bench({ range: [12, 20], history: [entry('2026-01-05', undefined, [25, 25, 24])] }),
    )
    expect(next).toMatchObject({ reps: [25, 25, 25], reason: { code: 'EXTEND_REPS' } })
  })

  it('turns a fixed rep target into more reps, then more weight', () => {
    const fixedReps = { sets: 4, range: [5, 5] as [number, number], targetRir: 1 }
    const first = prescribe(
      bench({ ...fixedReps, history: [entry('2026-01-05', 90, [5, 5, 5, 5], { targetRir: 1 })] }),
    )
    expect(first).toMatchObject({ weightKg: 90, reps: [6, 6, 6, 6], reason: { code: 'EXTEND_REPS' } })
    const second = prescribe(
      bench({ ...fixedReps, history: [entry('2026-01-05', 90, [6, 6, 6, 6], { targetRir: 1 })] }),
    )
    expect(second).toMatchObject({
      weightKg: 92.5,
      reps: [5, 5, 5, 5],
      reason: { code: 'ADD_WEIGHT' },
    })
  })
})

describe('S4: below the range', () => {
  it('holds the weight the first time and reduces it the second', () => {
    const once = [entry('2026-01-05', 80, [7, 6, 5], { targetRir: 2 })]
    expect(prescribe(bench({ history: once }))).toMatchObject({
      weightKg: 80,
      reps: [6, 6, 6],
      reason: { code: 'HOLD_BELOW_RANGE' },
    })
    const twice = [...once, entry('2026-01-08', 80, [6, 5, 5], { targetRir: 2 })]
    expect(prescribe(bench({ history: twice }))).toMatchObject({
      weightKg: 70,
      reps: [8, 8, 8],
      reason: { code: 'REDUCE', params: { pct: 10 } },
    })
  })

  it('does not reduce after a good session in between', () => {
    const history = [
      entry('2026-01-02', 80, [6, 5, 5]),
      entry('2026-01-05', 80, [7, 6, 6]),
      entry('2026-01-08', 80, [7, 6, 5]),
    ]
    expect(prescribe(bench({ history })).reason.code).toBe('HOLD_BELOW_RANGE')
  })
})

describe('S5: a session reduced for low readiness', () => {
  const normal = entry('2026-01-05', 80, [8, 8, 7], { targetRir: 3 })

  it('makes the session lighter and one set shorter', () => {
    const base = prescribe(bench({ history: [normal] }))
    const reduced = applyReadiness(base, 2, 2.5)
    expect(reduced).toMatchObject({
      weightKg: 75,
      baseWeightKg: 80,
      reps: [9, 9],
      targetRir: 3,
      reason: { code: 'READINESS_2', params: { baseCode: 'ADD_REPS' } },
    })
    expect(applyReadiness(base, 4, 2.5)).toBe(base)
  })

  it('computes the next prescription from the performance before the reduction', () => {
    const reducedSession = entry('2026-01-08', 75, [9, 9], {
      targetRir: 3,
      readinessScore: 2,
      prescription: {
        weightKg: 75,
        baseWeightKg: 80,
        reps: [9, 9],
        reason: { code: 'READINESS_2', params: {} },
      },
    })
    const next = prescribe(bench({ history: [normal, reducedSession] }))
    expect(next).toMatchObject({
      weightKg: 80,
      reps: [9, 9, 8],
      reason: { code: 'ADD_REPS' },
      reference: { date: '2026-01-05' },
    })
  })

  it('counts the session after all when the base weight was lifted anyway', () => {
    const ignoredReduction = entry('2026-01-08', 80, [9, 9, 9], {
      targetRir: 3,
      readinessScore: 2,
      prescription: {
        weightKg: 75,
        baseWeightKg: 80,
        reps: [9, 9],
        reason: { code: 'READINESS_2', params: {} },
      },
    })
    const next = prescribe(bench({ history: [normal, ignoredReduction] }))
    expect(next.reference?.date).toBe('2026-01-08')
  })

  it('holds the reps at readiness 3', () => {
    const base = prescribe(bench({ history: [normal] }))
    expect(applyReadiness(base, 3, 2.5)).toMatchObject({
      weightKg: 80,
      reps: [8, 8, 7],
      targetRir: 3,
      reason: { code: 'READINESS_3' },
    })
  })
})

function workout(
  id: string,
  date: string,
  loggedAt: number,
  sets: [number, number][],
  extra: Partial<WorkoutLog> = {},
): Doc<WorkoutLog> {
  return {
    id,
    type: 'workoutLog',
    updatedAt: loggedAt,
    schemaVersion: 1,
    data: {
      title: 'Góra A',
      status: 'done',
      date,
      loggedAt,
      exercises: [
        {
          exerciseId: 'bench',
          range: [6, 10],
          targetRir: 2,
          sets: sets.map(([weightKg, reps]) => ({ kind: 'work', weightKg, reps, done: true })),
        },
      ],
      ...extra,
    },
  }
}

describe('S6 and S19: history is the source of truth', () => {
  it('changes the next prescription when an old entry is corrected', () => {
    const before = [workout('a', '2026-01-05', 1, [[80, 10], [80, 10], [80, 10]])]
    expect(prescribe(bench({ history: exerciseEntries(before, 'bench') })).reason.code).toBe(
      'ADD_WEIGHT',
    )
    const after = [workout('a', '2026-01-05', 1, [[80, 10], [80, 10], [80, 8]])]
    expect(prescribe(bench({ history: exerciseEntries(after, 'bench') }))).toMatchObject({
      weightKg: 80,
      reps: [10, 10, 9],
      reason: { code: 'ADD_REPS' },
    })
  })

  it('orders workouts by training date, not by when they were entered', () => {
    const logs = [
      workout('later', '2026-01-08', 1, [[82.5, 7], [82.5, 7], [82.5, 7]]),
      workout('earlier', '2026-01-05', 2, [[80, 8], [80, 8], [80, 8]]),
    ]
    const next = prescribe(bench({ history: exerciseEntries(logs, 'bench') }))
    expect(next.reference?.date).toBe('2026-01-08')
    expect(next.weightKg).toBe(82.5)
  })

  it('ignores unfinished workouts, undone sets and warm-ups', () => {
    const logs = [
      workout('done', '2026-01-05', 1, [[80, 8], [80, 8], [80, 8]]),
      workout('open', '2026-01-08', 2, [[85, 8]], { status: 'in_progress' }),
    ]
    logs[0]?.data.exercises[0]?.sets.unshift({ kind: 'warmup', weightKg: 40, reps: 10, done: true })
    logs[0]?.data.exercises[0]?.sets.push({ kind: 'work', weightKg: 80, reps: 8, done: false })
    const entries = exerciseEntries(logs, 'bench')
    expect(entries).toHaveLength(1)
    expect(entries[0]).toMatchObject({ plannedSets: 4, range: [6, 10], targetRir: 2 })
    expect(entries[0]?.sets).toHaveLength(3)
  })

  it('leaves out entries dated after the workout being prescribed', () => {
    const history = [entry('2026-01-05', 80, [8, 8, 8]), entry('2026-01-20', 90, [8, 8, 8])]
    expect(prescribe(bench({ today: '2026-01-12', history })).weightKg).toBe(80)
  })
})

describe('S13: back after a break', () => {
  it('takes 5% off for every full week beyond two', () => {
    const next = prescribe(
      bench({ today: '2026-02-09', history: [entry('2026-01-05', 100, [8, 8, 8])] }),
    )
    expect(next).toMatchObject({
      weightKg: 85,
      reps: [7, 7, 7],
      reason: { code: 'RETURN_FROM_BREAK', params: { weeks: 5, pct: 15 } },
    })
  })

  it('caps the reduction at 20% and leaves 28 days alone', () => {
    const long = prescribe(
      bench({ today: '2026-06-01', history: [entry('2026-01-05', 100, [8, 8, 8])] }),
    )
    expect(long.weightKg).toBe(80)
    const fourWeeks = prescribe(
      bench({ today: '2026-02-02', history: [entry('2026-01-05', 100, [8, 8, 8])] }),
    )
    expect(fourWeeks.reason.code).toBe('ADD_REPS')
  })
})

describe('S17: a changed rep range', () => {
  it('recomputes the weight from the estimated max', () => {
    // 82.5 × 7 with 3 in reserve is an estimated max of 110 kg.
    const next = prescribe(
      bench({
        range: [10, 15],
        targetRir: 3,
        history: [entry('2026-01-05', 82.5, [7, 7, 7], { targetRir: 3, range: [6, 10] })],
      }),
    )
    expect(next).toMatchObject({ weightKg: 72.5, reps: [12, 12, 12], reason: { code: 'RANGE_CHANGE' } })
  })

  it('does not fire for entries that never recorded a range', () => {
    const next = prescribe(
      bench({ range: [10, 15], history: [entry('2026-01-05', 60, [12, 12, 11])] }),
    )
    expect(next.reason.code).toBe('ADD_REPS')
  })
})

describe('reported effort', () => {
  it('moves faster when there was much more in reserve than planned', () => {
    const top = prescribe(
      bench({ history: [entry('2026-01-05', 80, [10, 10, 10], { targetRir: 2, rir: 4 })] }),
    )
    expect(top).toMatchObject({
      weightKg: 85,
      reason: { code: 'ADD_WEIGHT_FAST', params: { deltaKg: 5 } },
    })
    const middle = prescribe(
      bench({ history: [entry('2026-01-05', 80, [8, 8, 7], { targetRir: 2, rir: 4 })] }),
    )
    expect(middle).toMatchObject({ reps: [10, 10, 9], reason: { code: 'ADD_REPS_FAST' } })
  })

  it('repeats the session when it was much harder than planned', () => {
    const next = prescribe(
      bench({ history: [entry('2026-01-05', 80, [8, 8, 7], { targetRir: 2, rir: 0 })] }),
    )
    expect(next).toMatchObject({ weightKg: 80, reps: [8, 8, 7], reason: { code: 'HOLD_HARD' } })
  })

  it('uses the RIR of single sets when the exercise has none', () => {
    const hard = entry('2026-01-05', 80, [8, 8, 7], { targetRir: 2 })
    hard.sets = hard.sets.map((done) => ({ ...done, rir: 0 }))
    expect(prescribe(bench({ history: [hard] })).reason.code).toBe('HOLD_HARD')
  })
})

describe('sets on different weights', () => {
  it('takes the weight most sets were done with, the heavier on a tie', () => {
    expect(workingWeight([set(65, 6), set(65, 6), set(60, 7)])).toBe(65)
    expect(workingWeight([set(70, 8), set(75, 8)])).toBe(75)
    expect(workingWeight([set(undefined, 8)])).toBeUndefined()
  })

  it('brings every set to the working weight before progressing', () => {
    const backOff: ExerciseEntry = {
      ...entry('2026-01-05', 65, [6, 6, 6]),
      sets: [set(65, 6), set(65, 6), set(65, 6), set(60, 7)],
      plannedSets: 4,
    }
    const next = prescribe(bench({ sets: 4, range: [6, 7], history: [backOff] }))
    expect(next).toMatchObject({
      weightKg: 65,
      reps: [6, 6, 6, 6],
      reason: { code: 'HOLD_MIXED_WEIGHT' },
    })
  })

  it('never reduces the weight because of lighter sets alone', () => {
    const ramp = (date: string): ExerciseEntry => ({
      ...entry(date, 75, [8, 8]),
      sets: [set(70, 8), set(75, 8), set(75, 8)],
      plannedSets: 3,
    })
    const next = prescribe(
      bench({ range: [8, 10], history: [ramp('2026-01-05'), ramp('2026-01-08')] }),
    )
    expect(next.reason.code).toBe('HOLD_MIXED_WEIGHT')
  })

  it('credits a heavier set with the reps it is worth at the working weight', () => {
    const heavyLast: ExerciseEntry = {
      ...entry('2026-01-05', 80, [10, 10]),
      sets: [set(80, 10), set(80, 10), set(85, 8)],
      plannedSets: 3,
    }
    // 85 × 8 is worth 10 reps at 80 kg, so the whole exercise is at the top.
    expect(prescribe(bench({ history: [heavyLast] })).reason.code).toBe('ADD_WEIGHT')
  })
})

describe('work without a weight to calculate with', () => {
  const pullUps = (overrides: Partial<PrescribeInput>) =>
    bench({ sets: 4, range: [6, 8], ...overrides })

  it('progresses by reps alone', () => {
    const next = prescribe(pullUps({ history: [entry('2026-01-05', undefined, [7, 7, 7, 6])] }))
    expect(next.weightKg).toBeUndefined()
    expect(next).toMatchObject({ reps: [8, 8, 8, 7], reason: { code: 'ADD_REPS' } })
    const top = prescribe(pullUps({ history: [entry('2026-01-05', undefined, [8, 8, 8, 8])] }))
    expect(top).toMatchObject({ reps: [9, 9, 9, 9], reason: { code: 'EXTEND_REPS' } })
  })

  it('adds load to a bodyweight exercise when the body mass is known', () => {
    const next = prescribe(
      pullUps({
        offsetKg: 80,
        targetRir: 2,
        history: [entry('2026-01-05', undefined, [8, 8, 8, 8], { targetRir: 2, rir: 3 })],
      }),
    )
    // 80 kg × 8 with 3 in reserve: 2.5 kg more still leaves 7 reps with 2 in reserve.
    expect(next).toMatchObject({ weightKg: 2.5, reps: [7, 7, 7, 7], reason: { code: 'ADD_WEIGHT' } })
  })

  it('holds below the range without reducing, and returns to the bottom after a break', () => {
    const history = [
      entry('2026-01-02', undefined, [5, 5, 4, 4]),
      entry('2026-01-05', undefined, [5, 5, 4, 4]),
    ]
    expect(prescribe(pullUps({ history }))).toMatchObject({
      reps: [6, 6, 6, 6],
      reason: { code: 'HOLD_BELOW_RANGE' },
    })
    const back = prescribe(pullUps({ today: '2026-03-01', history }))
    expect(back).toMatchObject({ reps: [7, 7, 7, 7], reason: { code: 'RETURN_FROM_BREAK' } })
    expect(back.weightKg).toBeUndefined()
  })

  it('progresses timed work in 5-second steps and keeps its weight', () => {
    const plank = (seconds: number[]): ExerciseEntry => ({
      ...entry('2026-01-05', undefined, []),
      sets: seconds.map((durationSec) => ({ kind: 'work', done: true, durationSec, weightKg: 10 })),
      plannedSets: seconds.length,
    })
    const next = prescribe(
      bench({ range: [30, 60], timed: true, history: [plank([40, 40, 35])] }),
    )
    expect(next).toMatchObject({ weightKg: 10, reps: [45, 45, 40], reason: { code: 'ADD_REPS' } })
    const top = prescribe(bench({ range: [30, 60], timed: true, history: [plank([60, 60, 60])] }))
    expect(top).toMatchObject({ weightKg: 10, reps: [65, 65, 65], reason: { code: 'EXTEND_REPS' } })
  })
})

describe('fixed work', () => {
  it('repeats the last values and never progresses or deloads', () => {
    const history = [entry('2026-01-05', 6, [8, 8])]
    const next = prescribe(
      bench({
        sets: 2,
        range: [8, 8],
        fixed: true,
        week: { index: 5, isDeload: true, blockStart: '2026-01-05' },
        history,
      }),
    )
    expect(next).toMatchObject({ weightKg: 6, reps: [8, 8], reason: { code: 'FIXED' } })
    expect(next.targetRir).toBeUndefined()
  })

  it('starts from the slot when there is no history', () => {
    const first = prescribe(bench({ sets: 3, range: [12, 12], fixed: true }))
    expect(first).toMatchObject({ reps: [12, 12, 12], reason: { code: 'FIXED' } })
    expect(first.weightKg).toBeUndefined()
  })
})

describe('the reference performance', () => {
  it('skips a session with fewer than half of the planned sets', () => {
    const history = [
      entry('2026-01-05', 80, [8, 8, 8]),
      entry('2026-01-08', 80, [5], { plannedSets: 3 }),
    ]
    const next = prescribe(bench({ history }))
    expect(next.reference?.date).toBe('2026-01-05')
    expect(next.reason.code).toBe('ADD_REPS')
  })

  it('falls back to the last performance when none qualifies', () => {
    const next = prescribe(
      bench({ history: [entry('2026-01-08', 80, [8], { plannedSets: 3 })] }),
    )
    expect(next).toMatchObject({ weightKg: 80, reps: [9, 9, 9], reason: { code: 'ADD_REPS' } })
  })

  it('fills sets the reference did not have with the lowest target', () => {
    const next = prescribe(bench({ sets: 4, history: [entry('2026-01-05', 80, [9, 8])] }))
    expect(next.reps).toEqual([10, 9, 9, 9])
  })
})

describe('stagnation', () => {
  /** A session the engine prescribed; only those are judged. */
  const planned = (date: string, weightKg: number, reps: number[]) =>
    entry(date, weightKg, reps, {
      prescription: { weightKg, reps, reason: { code: 'ADD_REPS', params: {} } },
    })

  it('counts reference performances in a row without progress', () => {
    const stuck = [
      planned('2026-01-01', 80, [8, 8, 7]),
      planned('2026-01-05', 80, [8, 8, 7]),
      planned('2026-01-08', 80, [8, 7, 7]),
      planned('2026-01-12', 80, [8, 8, 7]),
    ]
    expect(stalledStreak(stuck.slice(0, 3))).toBe(2)
    expect(stalledStreak(stuck)).toBe(0)
    const flat = stuck.map((item) => ({ ...item, sets: stuck[0]?.sets ?? [] }))
    expect(stalledStreak(flat)).toBe(3)
    expect(prescribe(bench({ today: '2026-01-15', history: flat })).stalledFor).toBe(3)
  })

  it('is not triggered by a normal block, where reps climb week by week', () => {
    const block = [
      planned('2026-01-05', 80, [8, 8, 7]),
      planned('2026-01-12', 80, [9, 9, 8]),
      planned('2026-01-19', 80, [10, 10, 10]),
      planned('2026-01-26', 82.5, [9, 8, 8]),
      planned('2026-02-09', 82.5, [7, 7, 7]),
      planned('2026-02-16', 82.5, [8, 8, 8]),
    ]
    expect(stalledStreak(block)).toBe(0)
    expect(prescribe(bench({ today: '2026-02-23', history: block })).stalledFor).toBeUndefined()
  })

  it('does not judge journal entries from before programming', () => {
    const journal = ['2026-01-01', '2026-01-05', '2026-01-08', '2026-01-12'].map((date) =>
      entry(date, 80, [8, 8, 7]),
    )
    expect(stalledStreak(journal)).toBe(0)
    expect(prescribe(bench({ today: '2026-01-15', history: journal })).stalledFor).toBeUndefined()
  })
})

describe('load steps', () => {
  it('snaps to the grid', () => {
    expect(toGrid(74.25, 2.5, 'nearest')).toBe(75)
    expect(toGrid(72.53, 2.5, 'down')).toBe(72.5)
    expect(toGrid(72, 2.5, 'down')).toBe(70)
    expect(toGrid(9.9999999, 2, 'down')).toBe(10)
  })
})
