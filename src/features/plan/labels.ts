import type { Block, Level, Weekday } from '@/domain'
import type { BlockWeek, WeekSession } from '@/engine'

export const WEEKDAY_SHORT: Record<Weekday, string> = {
  1: 'Pn',
  2: 'Wt',
  3: 'Śr',
  4: 'Cz',
  5: 'Pt',
  6: 'So',
  7: 'Nd',
}

export const WEEKDAY_LONG: Record<Weekday, string> = {
  1: 'poniedziałek',
  2: 'wtorek',
  3: 'środa',
  4: 'czwartek',
  5: 'piątek',
  6: 'sobota',
  7: 'niedziela',
}

export const LEVEL_OPTIONS: { value: Level; label: string }[] = [
  { value: 'beginner', label: 'Początkujący' },
  { value: 'intermediate', label: 'Średni' },
  { value: 'advanced', label: 'Zaawansowany' },
]

/** Days of the week in display order, starting from the user's first day. */
export function weekdaysFrom(first: Weekday): Weekday[] {
  return Array.from({ length: 7 }, (_, index) => (((first - 1 + index) % 7) + 1) as Weekday)
}

/** "Blok 2 · tydzień 3 z 5", or "Blok 2 · tydzień lżejszy (5 z 5)" in the deload week. */
export function blockWeekLabel(block: Block, week: BlockWeek): string {
  const total = block.workWeeks + 1
  return week.isDeload
    ? `Blok ${block.index} · tydzień lżejszy (${week.index} z ${total})`
    : `Blok ${block.index} · tydzień ${week.index} z ${total}`
}

export function sessionStatusLabel(session: WeekSession, today: string): string {
  switch (session.status) {
    case 'done':
      return 'wykonany'
    case 'in_progress':
      return 'w trakcie'
    case 'skipped':
      return session.skippedByUser ? 'pominięty' : 'niewykonany'
    default:
      if (session.overdue) {
        return 'zaległy'
      }
      return session.date === today ? 'dziś' : 'zaplanowany'
  }
}
