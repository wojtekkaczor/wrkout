import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { moveSession, restoreSession, skipSession, startWorkout } from '@/data'
import { addDays, weekdayOf, type BlockWeek, type WeekSession } from '@/engine'
import { Button, Sheet, formatDay, formatDayLong } from '@/ui'
import { WEEKDAY_SHORT, sessionStatusLabel } from './labels'
import { PrescriptionList } from './PrescriptionList'
import type { Plan } from './usePlan'

type SessionSheetProps = {
  plan: Plan
  week: BlockWeek
  session: WeekSession
  onClose: () => void
}

const linkClass =
  'flex min-h-12 items-center justify-center rounded-xl border border-border bg-surface-2 px-4 text-base font-semibold'

/**
 * One session of the plan: what the engine prescribes and what can be done
 * with it: start, log for its day, move, skip (FR-EDIT-5, FR-EDIT-6).
 */
export function SessionSheet({ plan, week, session, onClose }: SessionSheetProps) {
  const navigate = useNavigate()
  const [mode, setMode] = useState<'main' | 'move' | 'skip'>('main')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const template = plan.templates.get(session.templateId)
  const name = template?.data.name ?? 'Trening'
  const current = week.start <= plan.day && plan.day <= week.end
  const past = week.end < plan.day
  const open = session.status === 'planned' || session.status === 'skipped'

  const start = async (date: string) => {
    setBusy(true)
    try {
      const id = await startWorkout({ templateId: session.templateId, date })
      navigate(`/trening/${encodeURIComponent(id)}`)
    } finally {
      setBusy(false)
    }
  }
  const act = async (action: Promise<void>) => {
    setBusy(true)
    try {
      await action
      onClose()
    } finally {
      setBusy(false)
    }
  }

  // A session can move to any day of its week that has not passed.
  const targets = Array.from({ length: 7 }, (_, index) => addDays(week.start, index)).filter(
    (date) => date >= plan.day && date !== session.date,
  )

  return (
    <Sheet title={name} onClose={onClose}>
      <p className="-mt-2 text-[13px] text-muted">
        {formatDayLong(session.date)} · {sessionStatusLabel(session, plan.day)}
        {session.skipReason ? ` (${session.skipReason})` : ''}
      </p>

      {mode === 'main' && template && session.status !== 'done' ? (
        <>
          <PrescriptionList
            items={plan.preview(template.data, week)}
            exercises={plan.exercises}
            reasons
          />
          {current ? null : (
            <p className="text-[13px] text-muted">
              Wartości przewidywane: recepta powstaje przy otwarciu treningu, z najnowszych
              wyników.
            </p>
          )}
        </>
      ) : null}

      {mode === 'main' ? (
        <>
          {session.status === 'done' && session.logId ? (
            <Link to={`/postepy/trening/${encodeURIComponent(session.logId)}`} className={linkClass}>
              Zobacz trening
            </Link>
          ) : null}
          {session.status === 'in_progress' && session.logId ? (
            <Link
              to={`/trening/${encodeURIComponent(session.logId)}`}
              className="flex min-h-12 items-center justify-center rounded-xl bg-accent px-4 text-base font-semibold text-accent-contrast"
            >
              Kontynuuj
            </Link>
          ) : null}
          {open && current ? (
            <Button disabled={busy} onClick={() => void start(plan.day)}>
              {session.date === plan.day ? 'Zacznij' : 'Zrób dziś'}
            </Button>
          ) : null}
          {open && session.date < plan.day ? (
            <Button variant="secondary" disabled={busy} onClick={() => void start(session.date)}>
              Wpisz z datą {formatDay(session.date)}
            </Button>
          ) : null}
          {session.status === 'planned' && !past && targets.length > 0 ? (
            <Button variant="secondary" onClick={() => setMode('move')}>
              Przenieś
            </Button>
          ) : null}
          {session.status === 'planned' && !past ? (
            <Button variant="secondary" onClick={() => setMode('skip')}>
              Pomiń
            </Button>
          ) : null}
          {session.status === 'skipped' && session.skippedByUser ? (
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => void act(restoreSession(week.start, session.templateId))}
            >
              Przywróć
            </Button>
          ) : null}
          {template ? (
            <Link to={`/plan/trening/${encodeURIComponent(template.id)}`} className={linkClass}>
              Edytuj trening
            </Link>
          ) : null}
        </>
      ) : null}

      {mode === 'move' ? (
        <>
          <p className="text-[13px] text-muted">Na który dzień tego tygodnia?</p>
          <div className="grid grid-cols-4 gap-2">
            {targets.map((date) => (
              <button
                key={date}
                type="button"
                disabled={busy}
                aria-label={formatDayLong(date)}
                onClick={() => void act(moveSession(week.start, session.templateId, date))}
                className="min-h-12 rounded-xl border border-border bg-surface-2 text-base disabled:opacity-50"
              >
                {WEEKDAY_SHORT[weekdayOf(date)]}
              </button>
            ))}
          </div>
          <Button variant="secondary" onClick={() => setMode('main')}>
            Wróć
          </Button>
        </>
      ) : null}

      {mode === 'skip' ? (
        <>
          <label className="flex flex-col gap-1 text-[13px] text-muted">
            Powód (opcjonalnie)
            <input
              type="text"
              value={reason}
              maxLength={200}
              onChange={(event) => setReason(event.target.value)}
              className="min-h-12 rounded-xl border border-border bg-bg px-3 text-base text-text"
            />
          </label>
          <Button
            disabled={busy}
            onClick={() => void act(skipSession(week.start, session.templateId, reason))}
          >
            Pomiń ten trening
          </Button>
          <Button variant="secondary" onClick={() => setMode('main')}>
            Wróć
          </Button>
        </>
      ) : null}
    </Sheet>
  )
}
