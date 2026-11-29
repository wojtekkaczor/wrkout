import { describe, expect, it } from 'vitest'
import type { Doc, Exercise, WorkoutLog, WorkoutTemplate } from '@/domain'
import { defaultSettings } from '@/domain'
import { blockWeekByIndex } from './block'
import { estimateSessionMinutes, incrementFor, isFixedWork, prescribeSession } from './session'

const exercise = (overrides: Partial<Exercise>): Exercise => ({
  name: 'Ćwiczenie',
  tier: 'main',
  measure: 'reps',
  load: 'external',
  unilateral: false,
  secondary: [],
  ...overrides,
})

const exercises = new Map<string, Exercise>([
  ['squat', exercise({ name: 'Przysiad', incrementKind: 'barbell' })],
  ['curl', exercise({ name: 'Uginanie', tier: 'accessory', incrementKind: 'dumbbell' })],
  ['pogo', exercise({ name: 'Pogo', tier: 'accessory', load: 'none' })],
  ['plank', exercise({ name: 'Deska', tier: 'accessory', measure: 'time', load: 'none' })],
  ['new', exercise({ name: 'Nowe', tier: 'supplementary', incrementKind: 'machine' })],
])

const template: WorkoutTemplate = {
  name: 'Trening 1',
  order: 0,
  slots: [
    { id: 'a', exerciseId: 'pogo', sets: 3, range: [12, 12] },
    { id: 'b', exerciseId: 'squat', sets: 4, range: [5, 5], rir: 1, tempo: '3010' },
    { id: 'c', exerciseId: 'curl', sets: 3, range: [10, 15] },
    { id: 'd', exerciseId: 'plank', sets: 2, range: [30, 60] },
    { id: 'e', exerciseId: 'new', sets: 3, range: [8, 12] },
  ],
}

/** A workout from the journal, before programming was switched on. */
const journal: Doc<WorkoutLog> = {
  id: 'w1',
  type: 'workoutLog',
  updatedAt: 0,
  schemaVersion: 1,
  data: {
    title: 'Trening 1',
    status: 'done',
    date: '2026-01-02',
    loggedAt: 0,
    exercises: [
      { exerciseId: 'pogo', sets: [1, 2, 3].map(() => ({ kind: 'work', reps: 12, done: true })) },
      {
        exerciseId: 'squat',
        rir: 1,
        sets: [1, 2, 3, 4].map(() => ({ kind: 'work', weightKg: 90, reps: 5, done: true })),
      },
      {
        exerciseId: 'curl',
        sets: [12, 12, 11].map((reps) => ({ kind: 'work', weightKg: 10, reps, done: true })),
      },
      {
        exerciseId: 'plank',
        sets: [40, 35].map((durationSec) => ({ kind: 'work', durationSec, done: true })),
      },
    ],
  },
}

const block = {
  index: 1,
  startDate: '2026-01-05',
  workWeeks: 4,
  status: 'active' as const,
  sessions: [{ templateId: 't1', day: 1 as const }],
  source: 'user' as const,
}

function session(weekIndex: number, date: string) {
  return prescribeSession({
    template,
    logs: [journal],
    exercises,
    prefs: new Map(),
    increments: defaultSettings.increments,
    level: 'intermediate',
    week: blockWeekByIndex(block, weekIndex),
    date,
  })
}

describe('a session of the plan', () => {
  const [pogo, squat, curl, plank, fresh] = session(1, '2026-01-05').map((item) => item.logged)

  it('prescribes from the journal history without calibration', () => {
    // The block starts at 3 in reserve; 90 × 5 at 1 in reserve becomes 85 × 5.
    expect(squat).toMatchObject({
      exerciseId: 'squat',
      slotId: 'b',
      tier: 'main',
      range: [5, 5],
      targetRir: 3,
      tempo: '3010',
      prescription: { weightKg: 85, reps: [5, 5, 5, 5], reason: { code: 'BLOCK_START' } },
    })
    expect(squat?.sets).toEqual(
      [1, 2, 3, 4].map(() => ({ kind: 'work', done: false, weightKg: 85, reps: 5 })),
    )
    expect(curl).toMatchObject({ tier: 'accessory', targetRir: 2 })
    expect(curl?.prescription?.reason.code).toBe('BLOCK_START')
  })

  it('repeats fixed work as it was', () => {
    expect(pogo?.prescription).toEqual({ reps: [12, 12, 12], reason: { code: 'FIXED', params: {} } })
    expect(pogo?.targetRir).toBeUndefined()
    expect(pogo?.sets[0]).toEqual({ kind: 'work', done: false, reps: 12 })
  })

  it('fills timed work in seconds', () => {
    expect(plank?.sets).toEqual([
      { kind: 'work', done: false, durationSec: 40 },
      { kind: 'work', done: false, durationSec: 35 },
    ])
  })

  it('calibrates only what has never been done', () => {
    expect(fresh?.prescription).toEqual({
      reps: [10, 10, 10],
      reason: { code: 'CALIBRATE', params: { reps: 10, rir: 3 } },
    })
    expect(fresh?.sets[0]).toEqual({ kind: 'work', done: false, reps: 10 })
  })

  it('lowers the target RIR as the block goes on and deloads at the end', () => {
    const week4 = session(4, '2026-01-26').map((item) => item.logged)
    expect(week4[1]?.targetRir).toBe(1)
    const deload = session(5, '2026-02-02').map((item) => item.logged)
    expect(deload[1]).toMatchObject({
      targetRir: 4,
      prescription: { weightKg: 80, reps: [5, 5], reason: { code: 'DELOAD' } },
    })
    expect(deload[0]?.prescription?.reps).toEqual([12, 12, 12])
  })
})

describe('helpers', () => {
  it('picks the load step: own setting, equipment default, fallback', () => {
    const { increments } = defaultSettings
    const own = new Map([['squat', { exerciseId: 'squat', increment: 1.25 }]])
    expect(incrementFor('squat', exercises.get('squat'), own, increments)).toBe(1.25)
    expect(incrementFor('curl', exercises.get('curl'), new Map(), increments)).toBe(2)
    expect(incrementFor('pogo', exercises.get('pogo'), new Map(), increments)).toBe(2.5)
    expect(
      incrementFor('pull', exercise({ load: 'bodyweight' }), new Map(), increments),
    ).toBe(increments.bodyweight)
  })

  it('treats a fixed amount without a target RIR as fixed work', () => {
    expect(isFixedWork({ range: [12, 12] })).toBe(true)
    expect(isFixedWork({ range: [5, 5], rir: 1 })).toBe(false)
    expect(isFixedWork({ range: [8, 12] })).toBe(false)
  })

  it('estimates the length of a session', () => {
    // 5 min warm-up, then sets × (40 s + rest) and a minute per exercise.
    expect(estimateSessionMinutes(template, exercises)).toBe(50)
    expect(estimateSessionMinutes({ slots: [] }, exercises)).toBe(0)
  })
})
