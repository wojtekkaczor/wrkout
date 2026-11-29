import {
  plannedSessionId,
  type Block,
  type Day,
  type Doc,
  type PlannedSession,
  type Weekday,
  type WorkoutLog,
} from '@/domain'
import { addDays, dayToUtcMs, startOfWeek, weekdayOf } from '../dates'

const DAY_MS = 86_400_000

/** One calendar week of a block. Weeks are derived, never stored. */
export type BlockWeek = {
  start: Day
  end: Day
  /** 1-based; the deload week is `workWeeks + 1`. */
  index: number
  workWeeks: number
  isDeload: boolean
  blockStart: Day
}

export function blockLengthWeeks(block: Block): number {
  return block.workWeeks + 1
}

export function blockEndDay(block: Block): Day {
  return addDays(block.startDate, blockLengthWeeks(block) * 7 - 1)
}

export function blockWeekByIndex(
  block: Pick<Block, 'startDate' | 'workWeeks'>,
  index: number,
): BlockWeek {
  const start = addDays(block.startDate, (index - 1) * 7)
  return {
    start,
    end: addDays(start, 6),
    index,
    workWeeks: block.workWeeks,
    isDeload: index === block.workWeeks + 1,
    blockStart: block.startDate,
  }
}

/** The week of the block that contains `day`; nothing outside the block. */
export function blockWeek(block: Block, day: Day): BlockWeek | undefined {
  const days = Math.round((dayToUtcMs(day) - dayToUtcMs(block.startDate)) / DAY_MS)
  if (days < 0) {
    return undefined
  }
  const index = Math.floor(days / 7) + 1
  return index > blockLengthWeeks(block) ? undefined : blockWeekByIndex(block, index)
}

const SPREAD: Record<number, Weekday[]> = {
  1: [1],
  2: [1, 4],
  3: [1, 3, 5],
  4: [1, 2, 4, 5],
  5: [1, 2, 3, 5, 6],
  6: [1, 2, 3, 4, 5, 6],
  7: [1, 2, 3, 4, 5, 6, 7],
}

/** Training days for a number of weekly sessions, spread over the week. */
export function defaultSessionDays(count: number): Weekday[] {
  const days = SPREAD[Math.min(Math.max(count, 1), 7)] ?? [1]
  return Array.from({ length: count }, (_, index) => days[index % days.length] ?? 1)
}

/**
 * The block after `previous`, with the same sessions. It starts right after
 * it, or in the current week when more time has passed.
 */
export function nextBlock(previous: Block, today: Day, weekStart: Weekday): Block {
  const following = addDays(previous.startDate, blockLengthWeeks(previous) * 7)
  const current = startOfWeek(today, weekStart)
  return {
    index: previous.index + 1,
    startDate: addDays(following, 6) >= today ? following : current,
    workWeeks: previous.workWeeks,
    status: 'active',
    sessions: previous.sessions,
    source: 'engine',
  }
}

/** The date in the week starting at `weekStart` that falls on `day`. */
export function dateInWeek(weekStart: Day, day: Weekday): Day {
  return addDays(weekStart, (day - weekdayOf(weekStart) + 7) % 7)
}

export type SessionStatus = 'planned' | 'in_progress' | 'done' | 'skipped'

/** One session of a week, with its status worked out from the logs. */
export type WeekSession = {
  /** Also the id of the decision document, when there is one. */
  id: string
  templateId: string
  /** The planned day, or the training date once the session is logged. */
  date: Day
  status: SessionStatus
  logId?: string
  /** Planned, but its day has passed. */
  overdue: boolean
  /** Skipped by the user rather than left undone. */
  skippedByUser: boolean
  skipReason?: string
}

/**
 * The sessions of one week of the block: where they fall and whether they are
 * done. A finished workout carrying the session's id (or the same workout and
 * a date in this week) makes it done, so an entry added later needs no extra step.
 */
export function weekSessions(input: {
  block: Block
  week: BlockWeek
  /** All workouts, including those still being filled in. */
  logs: Doc<WorkoutLog>[]
  decisions: Map<string, PlannedSession>
  today: Day
}): WeekSession[] {
  const { block, week, logs, decisions, today } = input
  const sessions = block.sessions.map((session, order) => {
    const id = plannedSessionId(week.start, session.templateId)
    const decision = decisions.get(id)
    const planned =
      decision?.date !== undefined && decision.date >= week.start && decision.date <= week.end
        ? decision.date
        : dateInWeek(week.start, session.day)
    const matching = logs.filter(
      (log) =>
        log.data.plannedSessionId === id ||
        (log.data.plannedSessionId === undefined &&
          log.data.templateId === session.templateId &&
          log.data.date >= week.start &&
          log.data.date <= week.end),
    )
    const log =
      matching.find((candidate) => candidate.data.status === 'done') ??
      matching.find((candidate) => candidate.data.status === 'in_progress')
    const skippedByUser = decision?.status === 'skipped'
    let status: SessionStatus = 'planned'
    if (log) {
      status = log.data.status === 'done' ? 'done' : 'in_progress'
    } else if (skippedByUser || week.end < today) {
      status = 'skipped'
    }
    const result: WeekSession = {
      id,
      templateId: session.templateId,
      date: log?.data.date ?? planned,
      status,
      overdue: status === 'planned' && planned < today,
      skippedByUser: skippedByUser && !log,
    }
    if (log) {
      result.logId = log.id
    }
    if (decision?.skipReason && result.skippedByUser) {
      result.skipReason = decision.skipReason
    }
    return { result, order }
  })
  return sessions
    .sort((a, b) => a.result.date.localeCompare(b.result.date) || a.order - b.order)
    .map((session) => session.result)
}
