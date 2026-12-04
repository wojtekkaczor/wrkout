import { beforeEach, describe, expect, it } from 'vitest'
import { plannedSessionId, type WorkoutLog } from '@/domain'
import { generatePlan } from '@/engine'
import { db } from './db'
import { deleteTemplate, startWorkout } from './journal'
import {
  activeBlock,
  adoptGeneratedPlan,
  disableProgramming,
  loadProfile,
  moveSession,
  restoreSession,
  rollBlock,
  savePlan,
  skipSession,
} from './plan'
import { repos } from './repos'
import { loadSettings } from './settings'

// 2026-01-05 is a Monday.
const MONDAY = '2026-01-05'

async function seed() {
  await repos.exercises.put('squat', {
    name: 'Przysiad',
    tier: 'main',
    measure: 'reps',
    load: 'external',
    unilateral: false,
    secondary: [],
    incrementKind: 'barbell',
  })
  await repos.workoutTemplates.put('upper', {
    name: 'Trening 1',
    order: 0,
    slots: [{ id: 's1', exerciseId: 'squat', sets: 3, range: [6, 10] }],
  })
  await repos.workoutTemplates.put('lower', { name: 'Trening 2', order: 1, slots: [] })
  await repos.workoutTemplates.put('extra', {
    name: 'Dodatkowy',
    order: 2,
    slots: [{ id: 's1', exerciseId: 'squat', sets: 2, range: [6, 10] }],
  })
}

function journalWorkout(date: string, reps: number[]): WorkoutLog {
  return {
    title: 'Trening 1',
    status: 'done',
    date,
    loggedAt: 1,
    templateId: 'upper',
    exercises: [
      {
        exerciseId: 'squat',
        range: [6, 10],
        sets: reps.map((count) => ({ kind: 'work', weightKg: 80, reps: count, done: true })),
      },
    ],
  }
}

const plan = {
  level: 'intermediate' as const,
  sessions: [
    { templateId: 'upper', day: 1 as const },
    { templateId: 'lower', day: 4 as const },
  ],
  workWeeks: 4,
}

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()))
  await seed()
})

describe('switching programming on and off', () => {
  it('starts a block in the current week', async () => {
    expect(await activeBlock()).toBeUndefined()
    await savePlan({ ...plan, level: 'advanced', workWeeks: 5 }, '2026-01-07')
    const block = await activeBlock()
    expect(block?.id).toBe('block:2026-01-05')
    expect(block?.data).toEqual({
      index: 1,
      startDate: MONDAY,
      workWeeks: 5,
      status: 'active',
      sessions: plan.sessions,
      source: 'user',
    })
    expect((await loadProfile()).strengthLevel).toBe('advanced')
    expect((await loadSettings()).blockWorkWeeks).toBe(5)
  })

  it('can start the block next week; until then workouts are journal entries', async () => {
    await repos.workoutLogs.put('old', journalWorkout('2026-01-02', [8, 8, 7]))
    await savePlan({ ...plan, startNextWeek: true }, '2026-01-10')
    expect((await activeBlock())?.data).toMatchObject({ index: 1, startDate: '2026-01-12' })
    await rollBlock('2026-01-10')
    expect((await activeBlock())?.id).toBe('block:2026-01-12')
    const before = (
      await repos.workoutLogs.get(await startWorkout({ templateId: 'upper', date: '2026-01-10' }))
    )?.data
    expect(before?.plannedSessionId).toBeUndefined()
    expect(before?.exercises[0]?.sets.map((set) => set.reps)).toEqual([8, 8, 7])
  })

  it('updates the running block instead of starting another', async () => {
    await savePlan(plan, MONDAY)
    await savePlan({ ...plan, sessions: [{ templateId: 'upper', day: 2 }], workWeeks: 3 }, '2026-01-20')
    expect(await repos.blocks.list()).toHaveLength(1)
    expect((await activeBlock())?.data).toMatchObject({
      startDate: MONDAY,
      workWeeks: 3,
      sessions: [{ templateId: 'upper', day: 2 }],
    })
  })

  it('goes back to the journal and numbers a later block as the next one', async () => {
    await savePlan(plan, MONDAY)
    await disableProgramming()
    expect(await activeBlock()).toBeUndefined()
    await savePlan(plan, '2026-01-08')
    expect((await activeBlock())?.data.index).toBe(1)
    await disableProgramming()
    await savePlan(plan, '2026-03-04')
    expect((await activeBlock())?.data).toMatchObject({ index: 2, startDate: '2026-03-02' })
  })

  it('refuses a plan without sessions', async () => {
    await expect(savePlan({ ...plan, sessions: [] }, MONDAY)).rejects.toThrow()
  })
})

describe('moving on to the next block', () => {
  it('does nothing while the block lasts', async () => {
    await savePlan(plan, MONDAY)
    await rollBlock('2026-02-08')
    expect((await activeBlock())?.data.index).toBe(1)
  })

  it('opens the next block with the same sessions once the deload week is over', async () => {
    await savePlan(plan, MONDAY)
    await rollBlock('2026-02-10')
    const blocks = await repos.blocks.list()
    expect(blocks.map((block) => [block.id, block.data.status]).sort()).toEqual([
      ['block:2026-01-05', 'done'],
      ['block:2026-02-09', 'active'],
    ])
    expect((await activeBlock())?.data).toMatchObject({
      index: 2,
      sessions: plan.sessions,
      source: 'engine',
    })
    // Calling it again changes nothing.
    await rollBlock('2026-02-10')
    expect(await repos.blocks.list()).toHaveLength(2)
  })

  it('leaves out workouts that were deleted in the meantime', async () => {
    await savePlan(plan, MONDAY)
    await repos.workoutTemplates.remove('lower')
    await rollBlock('2026-02-09')
    expect((await activeBlock())?.data.sessions).toEqual([{ templateId: 'upper', day: 1 }])
  })

  it('takes a deleted workout out of the running week; the last one ends programming', async () => {
    await savePlan(plan, MONDAY)
    await deleteTemplate('lower')
    expect((await activeBlock())?.data.sessions).toEqual([{ templateId: 'upper', day: 1 }])
    await deleteTemplate('upper')
    expect(await activeBlock()).toBeUndefined()
  })
})

describe('decisions about a session', () => {
  const id = plannedSessionId(MONDAY, 'upper')

  it('stores a skip with its reason and removes it when taken back', async () => {
    await skipSession(MONDAY, 'upper', '  wyjazd ')
    expect((await repos.plannedSessions.get(id))?.data).toEqual({
      weekStart: MONDAY,
      templateId: 'upper',
      status: 'skipped',
      skipReason: 'wyjazd',
    })
    await restoreSession(MONDAY, 'upper')
    expect(await repos.plannedSessions.get(id)).toBeUndefined()
  })

  it('keeps a move when a skip is taken back', async () => {
    await moveSession(MONDAY, 'upper', '2026-01-09')
    await skipSession(MONDAY, 'upper')
    await restoreSession(MONDAY, 'upper')
    expect((await repos.plannedSessions.get(id))?.data).toEqual({
      weekStart: MONDAY,
      templateId: 'upper',
      status: 'planned',
      date: '2026-01-09',
    })
    await moveSession(MONDAY, 'upper')
    expect(await repos.plannedSessions.get(id)).toBeUndefined()
  })
})

describe('starting a workout', () => {
  it('prescribes a session of the plan from the journal history', async () => {
    await repos.workoutLogs.put('old', journalWorkout('2026-01-02', [8, 8, 7]))
    await savePlan(plan, MONDAY)
    const id = await startWorkout({ templateId: 'upper', date: '2026-01-13' })
    const log = (await repos.workoutLogs.get(id))?.data
    expect(log).toMatchObject({
      title: 'Trening 1',
      status: 'in_progress',
      date: '2026-01-13',
      templateId: 'upper',
      plannedSessionId: plannedSessionId('2026-01-12', 'upper'),
      context: { label: 'Blok 1 · tydzień 2', blockId: 'block:2026-01-05', weekIndex: 2, isDeload: false },
    })
    expect(log?.exercises[0]).toMatchObject({
      exerciseId: 'squat',
      slotId: 's1',
      targetRir: 2,
      prescription: { weightKg: 80, reps: [9, 9, 8], reason: { code: 'ADD_REPS' } },
    })
    expect(log?.exercises[0]?.sets).toEqual([
      { kind: 'work', done: false, weightKg: 80, reps: 9 },
      { kind: 'work', done: false, weightKg: 80, reps: 9 },
      { kind: 'work', done: false, weightKg: 80, reps: 8 },
    ])
  })

  it('reopens a planned session that is already being filled in', async () => {
    await savePlan(plan, MONDAY)
    const first = await startWorkout({ templateId: 'upper', date: MONDAY })
    const second = await startWorkout({ templateId: 'upper', date: '2026-01-06' })
    expect(second).toBe(first)
    expect(await repos.workoutLogs.list()).toHaveLength(1)
  })

  it('marks the deload week', async () => {
    await repos.workoutLogs.put('old', journalWorkout('2026-01-29', [8, 8, 8]))
    await savePlan(plan, MONDAY)
    const id = await startWorkout({ templateId: 'upper', date: '2026-02-03' })
    const log = (await repos.workoutLogs.get(id))?.data
    expect(log?.context).toMatchObject({ label: 'Blok 1 · deload', weekIndex: 5, isDeload: true })
    expect(log?.exercises[0]?.prescription).toMatchObject({
      weightKg: 72.5,
      reps: [6, 6],
      reason: { code: 'DELOAD' },
    })
  })

  it('fills in like last time outside the plan', async () => {
    await repos.workoutLogs.put('old', journalWorkout('2026-01-02', [8, 8, 7]))
    await savePlan(plan, MONDAY)
    // A workout that is not part of the week.
    const extra = (await repos.workoutLogs.get(await startWorkout({ templateId: 'extra', date: MONDAY })))?.data
    expect(extra?.plannedSessionId).toBeUndefined()
    expect(extra?.exercises[0]?.prescription).toBeUndefined()
    expect(extra?.exercises[0]?.sets.map((set) => set.reps)).toEqual([8, 8])
    // A day before the block started.
    const earlier = (
      await repos.workoutLogs.get(await startWorkout({ templateId: 'upper', date: '2026-01-03' }))
    )?.data
    expect(earlier?.plannedSessionId).toBeUndefined()
    expect(earlier?.exercises[0]?.sets.map((set) => set.reps)).toEqual([8, 8, 7])
  })
})

describe('a plan built from the interview', () => {
  const answers = {
    goal: 'physique' as const,
    level: 'advanced' as const,
    days: [1, 3, 5] as (1 | 3 | 5)[],
    sessionMinutes: 60,
    equipment: ['dumbbells' as const],
    priority: ['shoulders' as const],
    runsPerWeek: 3,
  }

  it('adds its sessions to "Moje treningi", stores the answers and starts a block', async () => {
    const generated = generatePlan(answers)
    await adoptGeneratedPlan({ answers, plan: generated }, '2026-01-07')

    const templates = (await repos.workoutTemplates.list()).filter(
      (template) => template.data.source === 'engine',
    )
    expect(templates.map((template) => template.data.name).sort()).toEqual(['Całe ciało', 'Dół', 'Góra'])
    const upper = templates.find((template) => template.data.name === 'Góra')
    expect(upper?.data).toMatchObject({ focus: 'upper', order: 3 })
    expect(upper?.data.slots[0]).toMatchObject({ role: 'push_horizontal', tier: 'main' })
    expect(new Set(upper?.data.slots.map((slot) => slot.id)).size).toBe(upper?.data.slots.length)
    // The catalogue exercises it uses are now ordinary exercise documents.
    for (const slot of upper?.data.slots ?? []) {
      expect(await repos.exercises.get(slot.exerciseId), slot.exerciseId).toBeDefined()
    }

    expect(await loadProfile()).toEqual({
      strengthLevel: 'advanced',
      goal: 'physique',
      priorityMuscles: ['shoulders'],
      equipment: ['dumbbells'],
      maxSessionMin: 60,
      runsPerWeek: 3,
    })
    const block = await activeBlock()
    expect(block?.data).toMatchObject({ index: 1, startDate: MONDAY, source: 'engine', status: 'active' })
    expect(block?.data.sessions.map((session) => session.day)).toEqual([1, 3, 5])
    expect(new Set(block?.data.sessions.map((session) => session.templateId))).toEqual(
      new Set(templates.map((template) => template.id)),
    )
  })

  it('replaces an earlier generated plan and keeps the user’s own workouts', async () => {
    await adoptGeneratedPlan({ answers, plan: generatePlan(answers) }, '2026-01-07', 1000)
    const four = { ...answers, days: [1, 2, 4, 5] as (1 | 2 | 4 | 5)[] }
    await adoptGeneratedPlan(
      { answers: four, plan: generatePlan(four), startNextWeek: true },
      '2026-01-20',
      2000,
    )

    const templates = await repos.workoutTemplates.list()
    const live = templates.filter((template) => !template.data.archived)
    expect(live.filter((template) => template.data.source === 'engine').map((t) => t.data.name).sort()).toEqual(
      ['Dół A', 'Dół B', 'Góra A', 'Góra B'],
    )
    expect(live.filter((template) => !template.data.source)).toHaveLength(3)
    expect(templates.filter((template) => template.data.archived)).toHaveLength(3)

    const blocks = await repos.blocks.list()
    expect(blocks.map((block) => [block.id, block.data.status, block.data.index]).sort()).toEqual([
      ['block:2026-01-05', 'done', 1],
      ['block:2026-01-26', 'active', 2],
    ])
    expect((await activeBlock())?.data.sessions).toHaveLength(4)
  })
})
