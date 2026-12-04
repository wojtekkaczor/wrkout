import { useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { skipSession, startWorkout } from '@/data'
import { addDays, weekdayOf, type BlockWeek, type WeekSession } from '@/engine'
import { WEEKDAY_LONG, WEEKDAY_SHORT, sessionStatusLabel } from '@/features/plan/labels'
import type { Plan } from '@/features/plan/usePlan'
import type { countDone } from '@/features/session/edit'
import { Button, CheckIcon, EXERCISES_FORMS, buttonClass, plural } from '@/ui'

type PlannedTodayProps = {
  plan: Plan
  week: BlockWeek
  /** Workouts being filled in, by id, to show how far they are. */
  progress: Map<string, ReturnType<typeof countDone>>
}

/**
 * "Dziś" with programming on. One card dominates: the session to do now, with
 * one button. Around it, quietly: what is overdue and the week at a glance
 * (docs/04-ux-ui.md §3.1 and §6.1).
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
  const [next] = sessions.filter(
    (session) => session.status === 'planned' && session.date > plan.day,
  )
  const doneToday = sessions.some(
    (session) => session.status === 'done' && session.date === plan.day,
  )
  const allDone =
    sessions.length > 0 &&
    sessions.every((session) => session.status === 'done' || session.status === 'skipped')

  /** The card of the session to do: the one loud element of the screen. */
  const hero = (session: WeekSession, label: string, action: ReactNode) => {
    const template = plan.templates.get(session.templateId)
    const slots = template?.data.slots ?? []
    const shown = slots.slice(0, 3)
    return (
      <section
        key={session.id}
        aria-label={name(session)}
        className="rounded-3xl bg-accent-soft p-5"
      >
        <p className="text-caption font-semibold text-accent">{label}</p>
        <h2 className="mt-1 text-title-sm [overflow-wrap:anywhere]">{name(session)}</h2>
        {template ? (
          <p className="tabular mt-1 text-sub text-muted">
            {plural(slots.length, EXERCISES_FORMS)} · około {plan.minutes(template.data)} min
          </p>
        ) : null}
        <ul className="mt-3 flex flex-col gap-0.5 text-sub text-muted">
          {shown.map((slot) => (
            <li key={slot.id} className="[overflow-wrap:anywhere]">
              {plan.exercises.get(slot.exerciseId)?.name ?? 'Nieznane ćwiczenie'}
            </li>
          ))}
          {slots.length > shown.length ? (
            <li className="text-faint">+ {plural(slots.length - shown.length, EXERCISES_FORMS)}</li>
          ) : null}
        </ul>
        <div className="mt-5">{action}</div>
      </section>
    )
  }

  return (
    <>
      {running.map((session) => {
        const done = session.logId ? progress.get(session.logId) : undefined
        return hero(
          session,
          done ? `W trakcie · ${done.done} z ${done.total} serii` : 'W trakcie',
          <Link
            to={`/trening/${encodeURIComponent(session.logId ?? '')}`}
            className={buttonClass('primary', 'w-full')}
          >
            Kontynuuj
          </Link>,
        )
      })}

      {running.length === 0
        ? todays.map((session) =>
            hero(
              session,
              'Dzisiejszy trening',
              <Button className="w-full" disabled={busy} onClick={() => void start(session, plan.day)}>
                Zacznij
              </Button>,
            ),
          )
        : null}

      {todays.length === 0 && running.length === 0 ? (
        allDone ? (
          <section className="rounded-3xl bg-surface p-5">
            <h2 className="text-title-sm">Tydzień zrobiony</h2>
            <p className="mt-1 text-sub text-muted">
              Wszystkie treningi z tego tygodnia są za Tobą. Kolejny tydzień ułoży się sam.
            </p>
          </section>
        ) : next ? (
          hero(
            next,
            doneToday
              ? `Dzisiejszy trening zrobiony · następny: ${WEEKDAY_LONG[weekdayOf(next.date)]}`
              : `Dziś wolne · najbliższy trening: ${WEEKDAY_LONG[weekdayOf(next.date)]}`,
            <Button
              variant="secondary"
              className="w-full"
              disabled={busy}
              onClick={() => void start(next, plan.day)}
            >
              Zrób dziś
            </Button>,
          )
        ) : null
      ) : null}

      {overdue.map((session) => (
        <section key={session.id} className="rounded-2xl bg-surface p-4">
          <h2 className="text-body font-semibold">Zaległe: {name(session)}</h2>
          <p className="text-sub text-muted">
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
            <Button
              variant="secondary"
              className="px-2"
              disabled={busy}
              onClick={() => void start(session, plan.day)}
            >
              Zrób dziś
            </Button>
            <Button
              variant="plain"
              className="px-2"
              disabled={busy}
              onClick={() => void skipSession(week.start, session.templateId)}
            >
              Pomiń
            </Button>
          </div>
        </section>
      ))}

      <ol aria-label="Ten tydzień" className="grid grid-cols-7 gap-1">
        {Array.from({ length: 7 }, (_, offset) => addDays(week.start, offset)).map((date) => {
          const ofDay = sessions.filter((session) => session.date === date)
          const isToday = date === plan.day
          const weekday = weekdayOf(date)
          const described = ofDay
            .map((session) => `${name(session)}, ${sessionStatusLabel(session, plan.day)}`)
            .join('; ')
          return (
            <li
              key={date}
              aria-label={`${WEEKDAY_LONG[weekday]}: ${described || 'wolne'}`}
              className={[
                'flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl',
                isToday ? 'bg-surface' : '',
              ].join(' ')}
            >
              <span
                className={`text-caption ${isToday ? 'font-semibold text-text' : 'text-faint'}`}
              >
                {WEEKDAY_SHORT[weekday]}
              </span>
              <span className="flex h-4 items-center gap-0.5">
                {ofDay.length === 0 ? <span className="size-1 rounded-full bg-surface-2" /> : null}
                {ofDay.map((session) =>
                  session.status === 'done' ? (
                    <span key={session.id} className="text-success">
                      <CheckIcon size={16} />
                    </span>
                  ) : session.status === 'skipped' ? (
                    <span key={session.id} className="h-0.5 w-3 rounded-full bg-faint" />
                  ) : (
                    <span
                      key={session.id}
                      className={[
                        'size-2.5 rounded-full',
                        session.overdue ? 'bg-warning' : 'bg-accent',
                      ].join(' ')}
                    />
                  ),
                )}
              </span>
            </li>
          )
        })}
      </ol>
    </>
  )
}
