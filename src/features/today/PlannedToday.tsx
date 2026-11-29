import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { skipSession, startWorkout } from '@/data'
import { addDays, weekdayOf, type BlockWeek, type WeekSession } from '@/engine'
import { WEEKDAY_LONG, WEEKDAY_SHORT } from '@/features/plan/labels'
import type { Plan } from '@/features/plan/usePlan'
import type { countDone } from '@/features/session/edit'
import { Button, Card, EXERCISES_FORMS, plural } from '@/ui'

const STRIP_MARK: Record<WeekSession['status'], string> = {
  done: '✓',
  in_progress: 'S',
  skipped: '–',
  planned: 'S',
}

type PlannedTodayProps = {
  plan: Plan
  week: BlockWeek
  /** Workouts being filled in, by id, to show how far they are. */
  progress: Map<string, ReturnType<typeof countDone>>
}

/**
 * "Dziś" with programming on: today's session with one button to start it,
 * what is overdue, and the week at a glance (docs/04-ux-ui.md §3.1).
 */
export function PlannedToday({ plan, week, progress }: PlannedTodayProps) {
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const sessions = plan.sessions(week)
  const name = (session: WeekSession) =>
    plan.templates.get(session.templateId)?.data.name ?? 'Trening'

  const start = async (session: WeekSession, date: string) => {
    setBusy(true)
    try {
      const id = await startWorkout({ templateId: session.templateId, date })
      navigate(`/trening/${encodeURIComponent(id)}`)
    } finally {
      setBusy(false)
    }
  }

  const running = sessions.filter((session) => session.status === 'in_progress')
  const overdue = sessions.filter((session) => session.overdue)
  const todays = sessions.filter(
    (session) => session.status === 'planned' && session.date === plan.day,
  )
  const upcoming = sessions.filter(
    (session) => session.status === 'planned' && session.date > plan.day,
  )
  const [next] = upcoming
  const doneToday = sessions.some(
    (session) => session.status === 'done' && session.date === plan.day,
  )
  const allDone =
    sessions.length > 0 &&
    sessions.every((session) => session.status === 'done' || session.status === 'skipped')

  const sessionCard = (session: WeekSession, action: string) => {
    const template = plan.templates.get(session.templateId)
    const slots = template?.data.slots ?? []
    const shown = slots.slice(0, 3)
    return (
      <Card key={session.id}>
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-xl font-semibold [overflow-wrap:anywhere]">{name(session)}</h2>
          {template ? (
            <span className="tabular shrink-0 text-[13px] text-muted">
              ~{plan.minutes(template.data)} min
            </span>
          ) : null}
        </div>
        {session.date !== plan.day ? (
          <p className="text-[13px] text-muted">Plan: {WEEKDAY_LONG[weekdayOf(session.date)]}</p>
        ) : null}
        <ul className="mt-2 text-muted">
          {shown.map((slot) => (
            <li key={slot.id} className="[overflow-wrap:anywhere]">
              {plan.exercises.get(slot.exerciseId)?.name ?? 'Nieznane ćwiczenie'}
            </li>
          ))}
          {slots.length > shown.length ? (
            <li>+ {plural(slots.length - shown.length, EXERCISES_FORMS)}</li>
          ) : null}
        </ul>
        <Button
          className="mt-3 w-full"
          disabled={busy}
          onClick={() => void start(session, plan.day)}
        >
          {action}
        </Button>
      </Card>
    )
  }

  return (
    <>
      {running.map((session) => {
        const done = session.logId ? progress.get(session.logId) : undefined
        return (
          <Link
            key={session.id}
            to={`/trening/${encodeURIComponent(session.logId ?? '')}`}
            className="flex min-h-14 items-center justify-between gap-3 rounded-xl bg-accent px-4 text-accent-contrast"
          >
            <span className="text-base font-semibold">Kontynuuj: {name(session)}</span>
            {done ? (
              <span className="tabular shrink-0 text-[13px]">
                {done.done} z {done.total} serii
              </span>
            ) : null}
          </Link>
        )
      })}

      {overdue.map((session) => (
        <Card key={session.id} title={`Zaległe: ${name(session)}`}>
          <p className="text-[13px] text-muted">
            Plan: {WEEKDAY_LONG[weekdayOf(session.date)]}. Zrobiony już trening wpisz z jego datą.
          </p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <Button
              variant="secondary"
              className="px-2"
              disabled={busy}
              onClick={() => void start(session, session.date)}
            >
              Wpisz
            </Button>
            <Button className="px-2" disabled={busy} onClick={() => void start(session, plan.day)}>
              Zrób dziś
            </Button>
            <Button
              variant="secondary"
              className="px-2"
              disabled={busy}
              onClick={() => void skipSession(week.start, session.templateId)}
            >
              Pomiń
            </Button>
          </div>
        </Card>
      ))}

      {todays.map((session) => sessionCard(session, 'Zacznij'))}

      {todays.length === 0 && running.length === 0 ? (
        allDone ? (
          <Card title="Tydzień zrobiony">
            <p className="text-muted">Wszystkie treningi z tego tygodnia są za Tobą.</p>
          </Card>
        ) : next ? (
          <>
            <p className="text-muted">
              {doneToday ? 'Dzisiejszy trening zrobiony. Następny:' : 'Dziś wolne. Najbliższy trening:'}
            </p>
            {sessionCard(next, 'Zrób dziś')}
          </>
        ) : null
      ) : null}

      <ol aria-label="Ten tydzień" className="grid grid-cols-7 gap-1">
        {Array.from({ length: 7 }, (_, offset) => addDays(week.start, offset)).map((date) => {
          const ofDay = sessions.filter((session) => session.date === date)
          const isToday = date === plan.day
          return (
            <li
              key={date}
              className={[
                'flex flex-col items-center rounded-xl py-2',
                isToday ? 'bg-surface-2' : '',
              ].join(' ')}
            >
              <span className={`text-[13px] ${isToday ? 'font-semibold text-accent' : 'text-muted'}`}>
                {WEEKDAY_SHORT[weekdayOf(date)]}
              </span>
              <span className="tabular text-base">
                {ofDay.length === 0 ? '·' : ofDay.map((session) => STRIP_MARK[session.status]).join('')}
              </span>
            </li>
          )
        })}
      </ol>
    </>
  )
}
