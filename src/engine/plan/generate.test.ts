import { describe, expect, it } from 'vitest'
import { CATALOG_EXERCISES } from '@/catalog'
import { slotSchema, type MuscleGroup } from '@/domain'
import { generatePlan, isAvailable, type PlanAnswers } from './generate'

const byId = new Map(CATALOG_EXERCISES.map((exercise) => [exercise.id, exercise]))

const answers = (overrides: Partial<PlanAnswers> = {}): PlanAnswers => ({
  goal: 'physique',
  level: 'intermediate',
  days: [1, 2, 4, 5],
  sessionMinutes: 90,
  equipment: ['gym'],
  priority: [],
  runsPerWeek: 0,
  ...overrides,
})

const exerciseIds = (plan: ReturnType<typeof generatePlan>) =>
  plan.sessions.map((session) => session.slots.map((slot) => slot.exerciseId))

const weeklyOn = (plan: ReturnType<typeof generatePlan>, muscles: MuscleGroup[]) =>
  muscles.reduce((total, muscle) => total + plan.weeklySets[muscle], 0)

describe('the split', () => {
  it('follows the number of training days', () => {
    const names = (days: PlanAnswers['days']) =>
      generatePlan(answers({ days })).sessions.map((session) => session.name)
    expect(names([1, 4])).toEqual(['Całe ciało A', 'Całe ciało B'])
    expect(names([1, 3, 5])).toEqual(['Góra', 'Dół', 'Całe ciało'])
    expect(names([1, 2, 4, 5])).toEqual(['Góra A', 'Dół A', 'Góra B', 'Dół B'])
    expect(names([1, 2, 3, 5, 6])).toEqual(['Góra', 'Dół', 'Push', 'Pull', 'Nogi'])
    expect(names([1, 2, 3, 4, 5, 6])).toHaveLength(6)
    expect(generatePlan(answers({ days: [1, 2, 3, 4, 5, 6] })).split).toBe('ppl')
  })

  it('puts the sessions on the chosen days, in order', () => {
    const plan = generatePlan(answers({ days: [2, 3, 5, 7] }))
    expect(plan.sessions.map((session) => session.day)).toEqual([2, 3, 5, 7])
  })

  it('gives the same plan for the same answers', () => {
    expect(generatePlan(answers())).toEqual(generatePlan(answers()))
  })
})

describe('exercises', () => {
  it('builds valid slots from catalogue exercises, none twice in a session', () => {
    for (const days of [[1, 4], [1, 3, 5], [1, 2, 4, 5], [1, 2, 3, 5, 6], [1, 2, 3, 4, 5, 6]]) {
      const plan = generatePlan(answers({ days: days as PlanAnswers['days'] }))
      for (const session of plan.sessions) {
        expect(session.slots.length).toBeGreaterThanOrEqual(4)
        expect(new Set(session.slots.map((slot) => slot.exerciseId)).size).toBe(session.slots.length)
        for (const [index, slot] of session.slots.entries()) {
          expect(byId.has(slot.exerciseId), slot.exerciseId).toBe(true)
          expect(slotSchema.safeParse({ id: `s${index}`, ...slot }).success).toBe(true)
        }
      }
    }
  })

  it('leads each upper day with a different main lift and varies the rest', () => {
    const [upperA, , upperB] = exerciseIds(generatePlan(answers()))
    expect(upperA?.[0]).toBe('cat:bench-press')
    expect(upperB?.[0]).toBe('cat:overhead-press')
    // The other press of each day is a different exercise from the other day's lead.
    expect(upperA).not.toContain('cat:overhead-press')
    expect(upperB).not.toContain('cat:bench-press')
    expect(new Set([...(upperA ?? []), ...(upperB ?? [])]).size).toBe(14)
  })

  it('uses only what the equipment allows', () => {
    const home = generatePlan(answers({ equipment: ['dumbbells'] }))
    const floor = generatePlan(answers({ equipment: [] }))
    const bar = generatePlan(answers({ equipment: ['pullup_bar'] }))
    const needsOf = (plan: typeof home) =>
      new Set(exerciseIds(plan).flat().map((id) => byId.get(id)?.needs))
    expect(needsOf(home)).toEqual(new Set(['dumbbells', undefined]))
    expect(needsOf(floor)).toEqual(new Set([undefined]))
    expect(exerciseIds(bar).flat()).toContain('cat:pull-up')
    // Even on the floor there is some work for the back.
    expect(floor.weeklySets.back).toBeGreaterThan(0)
  })

  it('knows which exercises a setup allows', () => {
    expect(isAvailable({ needs: 'gym' }, ['dumbbells'])).toBe(false)
    expect(isAvailable({ needs: 'dumbbells' }, ['gym'])).toBe(true)
    expect(isAvailable({ needs: 'pullup_bar' }, ['dumbbells', 'pullup_bar'])).toBe(true)
    expect(isAvailable({}, [])).toBe(true)
  })
})

describe('sets and reps', () => {
  it('sets the rep ranges by goal, keeping light isolation work high', () => {
    const first = (goal: PlanAnswers['goal']) => generatePlan(answers({ goal })).sessions[0]?.slots
    expect(first('physique')?.[0]?.range).toEqual([6, 10])
    expect(first('strength')?.[0]?.range).toEqual([4, 6])
    expect(first('fitness')?.[0]?.range).toEqual([8, 12])
    const lateral = first('strength')?.find((slot) => slot.exerciseId === 'cat:lateral-raise')
    expect(lateral?.range).toEqual([12, 20])
  })

  it('does not load a main slot heavily when the exercise is not a main lift', () => {
    const pull = generatePlan(answers({ days: [1, 2, 3, 4, 5, 6], goal: 'strength' })).sessions[1]
    expect(pull?.slots[0]).toMatchObject({ exerciseId: 'cat:lat-pulldown', tier: 'main', range: [6, 10] })
  })

  it('gives more weekly sets with experience and to priority muscles', () => {
    const all = (plan: ReturnType<typeof generatePlan>) =>
      Object.values(plan.weeklySets).reduce((sum, sets) => sum + sets, 0)
    expect(all(generatePlan(answers({ level: 'advanced' })))).toBeGreaterThan(
      all(generatePlan(answers({ level: 'beginner' }))),
    )
    const plain = generatePlan(answers())
    const focused = generatePlan(answers({ priority: ['chest'] }))
    expect(focused.weeklySets.chest).toBeGreaterThan(plain.weeklySets.chest)
    expect(focused.targets.chest).toBe(14)
  })

  it('takes leg work off for runners, never below the weekly minimum target', () => {
    const legs: MuscleGroup[] = ['quads', 'hamstrings', 'glutes', 'calves']
    const none = generatePlan(answers({ runsPerWeek: 0 }))
    const some = generatePlan(answers({ runsPerWeek: 3 }))
    const many = generatePlan(answers({ runsPerWeek: 5 }))
    expect([none.legFactor, some.legFactor, many.legFactor]).toEqual([1, 0.85, 0.7])
    expect(weeklyOn(some, legs)).toBeLessThan(weeklyOn(none, legs))
    expect(weeklyOn(many, legs)).toBeLessThanOrEqual(weeklyOn(some, legs))
    expect(many.targets.quads).toBe(7)
    expect(weeklyOn(many, ['chest', 'biceps'])).toBe(weeklyOn(none, ['chest', 'biceps']))
  })

  it('keeps every exercise between two and five sets', () => {
    for (const level of ['beginner', 'intermediate', 'advanced'] as const) {
      const plan = generatePlan(answers({ level, priority: ['back', 'shoulders', 'quads'] }))
      for (const slot of plan.sessions.flatMap((session) => session.slots)) {
        expect(slot.sets).toBeGreaterThanOrEqual(2)
        expect(slot.sets).toBeLessThanOrEqual(5)
      }
    }
  })
})

describe('session length', () => {
  it('fits every session into the time the user has', () => {
    for (const sessionMinutes of [45, 60, 75]) {
      const plan = generatePlan(answers({ sessionMinutes, level: 'advanced' }))
      for (const session of plan.sessions) {
        expect(session.minutes, `${session.name} @ ${sessionMinutes}`).toBeLessThanOrEqual(sessionMinutes)
        expect(session.slots.length).toBeGreaterThanOrEqual(3)
      }
    }
  })

  it('trims accessory work first and keeps the main lift whole', () => {
    const long = generatePlan(answers({ sessionMinutes: 90 })).sessions[0]
    const short = generatePlan(answers({ sessionMinutes: 45 })).sessions[0]
    expect(long?.trimmed).toBe(false)
    expect(short?.trimmed).toBe(true)
    expect(short?.slots[0]).toEqual(long?.slots[0])
    expect(short?.slots.length).toBeLessThan(long?.slots.length ?? 0)
  })
})
