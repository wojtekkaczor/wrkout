import { useState } from 'react'
import { addDays, blockWeekByIndex, weekdayOf, type WeekSession } from '@/engine'
import { Card, formatDayRange } from '@/ui'
import { WEEKDAY_SHORT, sessionStatusLabel } from './labels'
import { SessionSheet } from './SessionSheet'
import type { Plan } from './usePlan'

const MARKS: Record<WeekSession['status'], string> = {
  done: '✓',
  in_progress: '',
  skipped: '',
  planned: '',
}

/** A week of the running block, day by day (FR-PLAN-3). */
export function WeekCard({ plan }: { plan: Plan }) {
  const block = plan.block?.data
  const [shown, setShown] = useState<number>()
  const [openId, setOpenId] = useState<string>()
  if (!block) {
    return null
  }
  const total = block.workWeeks + 1
  const index = Math.min(shown ?? plan.week?.index ?? 1, total)
  const week = blockWeekByIndex(block, index)
  const sessions = plan.sessions(week)
  const open = sessions.find((session) => session.id === openId)
  const days = Array.from({ length: 7 }, (_, offset) => addDays(week.start, offset))
  const arrow = 'min-h-12 min-w-12 rounded-xl text-headline text-accent disabled:text-muted disabled:opacity-40'

  return (
    <Card>
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          aria-label="Poprzedni tydzień"
          disabled={index <= 1}
          onClick={() => setShown(index - 1)}
          className={arrow}
        >
          ‹
        </button>
        <div className="text-center">
          <p className="text-body font-semibold">
            {week.isDeload ? 'Tydzień lżejszy' : `Tydzień ${index}`} z {total}
          </p>
          <p className="tabular text-caption text-muted">{formatDayRange(week.start, week.end)}</p>
        </div>
        <button
          type="button"
          aria-label="Następny tydzień"
          disabled={index >= total}
          onClick={() => setShown(index + 1)}
          className={arrow}
        >
          ›
        </button>
      </div>

      <ul className="mt-2 divide-y divide-border">
        {days.map((date) => {
          const ofDay = sessions.filter((session) => session.date === date)
          const isToday = date === plan.day
          return (
            <li key={date} className="flex items-start gap-3 py-1">
              <span
                className={[
                  'tabular flex min-h-12 w-12 shrink-0 items-center text-caption',
                  isToday ? 'font-semibold text-accent' : 'text-faint',
                ].join(' ')}
              >
                {WEEKDAY_SHORT[weekdayOf(date)]} {Number(date.slice(8))}
              </span>
              <div className="flex min-w-0 flex-1 flex-col">
                {ofDay.length === 0 ? (
                  <span className="flex min-h-12 items-center text-faint">wolne</span>
                ) : null}
                {ofDay.map((session) => {
                  const template = plan.templates.get(session.templateId)
                  return (
                    <button
                      key={session.id}
                      type="button"
                      onClick={() => setOpenId(session.id)}
                      className="flex min-h-12 items-center justify-between gap-3 text-left"
                    >
                      <span
                        className={[
                          'min-w-0 text-body font-semibold [overflow-wrap:anywhere]',
                          session.status === 'skipped' ? 'text-faint line-through' : '',
                        ].join(' ')}
                      >
                        {MARKS[session.status] ? `${MARKS[session.status]} ` : ''}
                        {template?.data.name ?? 'Usunięty trening'}
                      </span>
                      <span
                        className={[
                          'tabular shrink-0 text-caption',
                          session.status === 'done'
                            ? 'font-medium text-success'
                            : session.overdue
                              ? 'font-medium text-warning'
                              : 'text-muted',
                        ].join(' ')}
                      >
                        {session.status === 'planned' && template && !session.overdue
                          ? `~${plan.minutes(template.data)} min`
                          : sessionStatusLabel(session, plan.day)}
                      </span>
                    </button>
                  )
                })}
              </div>
            </li>
          )
        })}
      </ul>

      {open ? (
        <SessionSheet plan={plan} week={week} session={open} onClose={() => setOpenId(undefined)} />
      ) : null}
    </Card>
  )
}
