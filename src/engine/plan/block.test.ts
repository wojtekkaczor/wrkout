import { describe, expect, it } from 'vitest'
import {
  plannedSessionId,
  type Block,
  type Doc,
  type PlannedSession,
  type WorkoutLog,
  type WorkoutTemplate,
} from '@/domain'
import {
  blockEndDay,
  blockWeek,
  dateInWeek,
  defaultSessionDays,
  nextBlock,
  weekSessions,
} from './block'

// 2026-01-05 is a Monday.
const block: Block = {
  index: 1,
  startDate: '2026-01-05',
  workWeeks: 4,
  status: 'active',
  sessions: [
    { templateId: 'upper', day: 1 },
    { templateId: 'lower', day: 4 },
  ],
  source: 'user',
}

function log(id: string, date: string, data: Partial<WorkoutLog> = {}): Doc<WorkoutLog> {
  return {
    id,
    type: 'workoutLog',
    updatedAt: 0,
    schemaVersion: 1,
    data: { title: 'Trening', status: 'done', date, loggedAt: 0, exercises: [], ...data },
  }
}

describe('weeks of a block', () => {
  it('counts weeks from the start date and ends with the deload', () => {
    expect(blockWeek(block, '2026-01-05')).toMatchObject({ index: 1, isDeload: false })
    expect(blockWeek(block, '2026-01-11')).toMatchObject({ index: 1, end: '2026-01-11' })
    expect(blockWeek(block, '2026-01-12')).toMatchObject({ index: 2, start: '2026-01-12' })
    expect(blockWeek(block, '2026-02-04')).toMatchObject({ index: 5, isDeload: true })
    expect(blockEndDay(block)).toBe('2026-02-08')
  })

  it('knows nothing outside the block', () => {
    expect(blockWeek(block, '2026-01-04')).toBeUndefined()
    expect(blockWeek(block, '2026-02-09')).toBeUndefined()
  })

  it('spreads sessions over the week', () => {
    expect(defaultSessionDays(2)).toEqual([1, 4])
    expect(defaultSessionDays(3)).toEqual([1, 3, 5])
    expect(defaultSessionDays(4)).toEqual([1, 2, 4, 5])
    expect(dateInWeek('2026-01-05', 4)).toBe('2026-01-08')
    // A week that starts on Sunday.
    expect(dateInWeek('2026-01-04', 1)).toBe('2026-01-05')
  })
})

describe('S16: the next block', () => {
  it('follows straight on and keeps the sessions, pinned exercises included', () => {
    const upper: WorkoutTemplate = {
      name: 'Góra',
      order: 0,
      slots: [{ id: 's1', exerciseId: 'bench', sets: 3, range: [6, 10], locked: true }],
    }
    const next = nextBlock(block, '2026-02-09', 1)
    expect(next).toMatchObject({ index: 2, startDate: '2026-02-09', workWeeks: 4, status: 'active' })
    // The block points at "Moje treningi", so a pinned slot stays exactly as it is.
    expect(next.sessions).toEqual(block.sessions)
    expect(upper.slots[0]?.locked).toBe(true)
  })

  it('starts in the current week after a longer gap', () => {
    expect(nextBlock(block, '2026-02-12', 1).startDate).toBe('2026-02-09')
    expect(nextBlock(block, '2026-03-11', 1).startDate).toBe('2026-03-09')
  })
})

describe('sessions of a week', () => {
  const week = blockWeek(block, '2026-01-12')
  if (!week) {
    throw new Error('week expected')
  }
  const upperId = plannedSessionId('2026-01-12', 'upper')
  const lowerId = plannedSessionId('2026-01-12', 'lower')
  const sessions = (
    logs: Doc<WorkoutLog>[],
    today: string,
    decisions: [string, PlannedSession][] = [],
  ) => weekSessions({ block, week, logs, decisions: new Map(decisions), today })

  it('puts each session on its day', () => {
    expect(sessions([], '2026-01-12')).toEqual([
      { id: upperId, templateId: 'upper', date: '2026-01-12', status: 'planned', overdue: false, skippedByUser: false },
      { id: lowerId, templateId: 'lower', date: '2026-01-15', status: 'planned', overdue: false, skippedByUser: false },
    ])
  })

  it('marks a planned session overdue once its day has passed', () => {
    const [upper, lower] = sessions([], '2026-01-14')
    expect(upper).toMatchObject({ status: 'planned', overdue: true })
    expect(lower).toMatchObject({ status: 'planned', overdue: false })
  })

  it('is done when a finished workout carries its id, on whatever day', () => {
    const logs = [log('w1', '2026-01-14', { plannedSessionId: upperId, templateId: 'upper' })]
    const [first, second] = sessions(logs, '2026-01-16')
    expect(first).toMatchObject({ templateId: 'upper', status: 'done', date: '2026-01-14', logId: 'w1' })
    expect(second).toMatchObject({ templateId: 'lower', status: 'planned', overdue: true })
  })

  it('also counts a workout of the same template logged in that week', () => {
    const logs = [log('w1', '2026-01-13', { templateId: 'upper' })]
    expect(sessions(logs, '2026-01-13')[0]).toMatchObject({ status: 'done', logId: 'w1' })
    const lastWeek = [log('w0', '2026-01-09', { templateId: 'upper' })]
    expect(sessions(lastWeek, '2026-01-13')[0]?.status).toBe('planned')
  })

  it('shows a workout being filled in', () => {
    const logs = [log('w1', '2026-01-12', { plannedSessionId: upperId, status: 'in_progress' })]
    expect(sessions(logs, '2026-01-12')[0]).toMatchObject({ status: 'in_progress', logId: 'w1' })
  })

  it('respects a skip, until the session is logged after all', () => {
    const skip: [string, PlannedSession] = [
      upperId,
      { weekStart: '2026-01-12', templateId: 'upper', status: 'skipped', skipReason: 'wyjazd' },
    ]
    expect(sessions([], '2026-01-13', [skip])[0]).toMatchObject({
      status: 'skipped',
      skippedByUser: true,
      skipReason: 'wyjazd',
      overdue: false,
    })
    const logs = [log('w1', '2026-01-13', { plannedSessionId: upperId })]
    expect(sessions(logs, '2026-01-13', [skip])[0]).toMatchObject({
      status: 'done',
      skippedByUser: false,
    })
  })

  it('moves a session to another day of the week', () => {
    const move: [string, PlannedSession] = [
      upperId,
      { weekStart: '2026-01-12', templateId: 'upper', status: 'planned', date: '2026-01-17' },
    ]
    const moved = sessions([], '2026-01-14', [move])
    expect(moved.map((session) => [session.templateId, session.date, session.overdue])).toEqual([
      ['lower', '2026-01-15', false],
      ['upper', '2026-01-17', false],
    ])
  })

  it('shows what was left undone once the week is over', () => {
    const logs = [log('w1', '2026-01-12', { plannedSessionId: upperId })]
    const past = sessions(logs, '2026-01-20')
    expect(past.map((session) => session.status)).toEqual(['done', 'skipped'])
    expect(past[1]).toMatchObject({ skippedByUser: false, overdue: false })
    // An entry added afterwards turns it into done.
    const late = [...logs, log('w2', '2026-01-18', { plannedSessionId: lowerId })]
    expect(sessions(late, '2026-01-20').map((session) => session.status)).toEqual(['done', 'done'])
  })
})
