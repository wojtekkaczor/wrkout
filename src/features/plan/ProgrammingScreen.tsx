import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { STARTER_SETS } from '@/catalog'
import { addStarterSet, disableProgramming, savePlan } from '@/data'
import type { Block, Level, Weekday } from '@/domain'
import {
  addDays,
  blockWeekByIndex,
  dateInWeek,
  defaultSessionDays,
  startOfWeek,
} from '@/engine'
import { Button, Card, ChoiceChips, Screen, Segmented, formatDayLong } from '@/ui'
import { LEVEL_OPTIONS, WEEKDAY_LONG, WEEKDAY_SHORT, weekdaysFrom } from './labels'
import { PrescriptionList } from './PrescriptionList'
import { usePlan, type Plan } from './usePlan'

const WORK_WEEKS = [3, 4, 5, 6].map((value) => ({ value, label: String(value) }))

const START_OPTIONS: { value: 'this' | 'next'; label: string }[] = [
  { value: 'this', label: 'Ten tydzień' },
  { value: 'next', label: 'Następny tydzień' },
]

type Draft = {
  level: Level
  workWeeks: number
  /** Chosen day per workout; a workout without one is not part of the week. */
  days: Map<string, Weekday>
  /** When a new block starts; decided from the chosen days until the user picks. */
  start?: 'this' | 'next'
}

function initialDraft(plan: Plan): Draft {
  if (plan.block) {
    return {
      level: plan.level,
      workWeeks: plan.block.data.workWeeks,
      days: new Map(plan.block.data.sessions.map((session) => [session.templateId, session.day])),
    }
  }
  const spread = defaultSessionDays(plan.templateList.length)
  return {
    level: plan.level,
    workWeeks: plan.settings.blockWorkWeeks,
    days: new Map(plan.templateList.map((template, index) => [template.id, spread[index] ?? 1])),
  }
}

/**
 * Switching programming on, and later changing the plan: experience, the
 * workouts of the week with their days, the block length, and a preview of the
 * week the engine will prescribe (FR-ONB-1, 4, 8; FR-EDIT-1).
 */
export function ProgrammingScreen() {
  const plan = usePlan()
  if (!plan) {
    return <Screen title="Programowanie" back={{ to: '/plan', label: 'Plan' }}>{null}</Screen>
  }
  return <ProgrammingForm plan={plan} />
}

function ProgrammingForm({ plan }: { plan: Plan }) {
  const navigate = useNavigate()
  const [edited, setEdited] = useState<Draft>()
  const [busy, setBusy] = useState(false)
  const [confirmOff, setConfirmOff] = useState(false)
  const running = plan.block !== undefined
  // Until the first change the form follows the stored plan and workouts.
  const draft = edited ?? initialDraft(plan)
  const change = (patch: Partial<Draft>) => setEdited({ ...draft, ...patch })
  const weekdays = weekdaysFrom(plan.settings.weekStart)

  const sessions: Block['sessions'] = plan.templateList.flatMap((template) => {
    const day = draft.days.get(template.id)
    return day === undefined ? [] : [{ templateId: template.id, day }]
  })

  // A new plan starts next week when none of its days is still ahead this week.
  const thisWeek = startOfWeek(plan.day, plan.settings.weekStart)
  const anyDayLeft = sessions.some((session) => dateInWeek(thisWeek, session.day) >= plan.day)
  const start = draft.start ?? (anyDayLeft || sessions.length === 0 ? 'this' : 'next')
  const startDate = start === 'next' ? addDays(thisWeek, 7) : thisWeek
  // The week shown in the preview: the running one, or the first of a new block.
  const previewWeek =
    (running ? plan.week : undefined) ??
    blockWeekByIndex(
      running && plan.block
        ? plan.block.data
        : { startDate, workWeeks: draft.workWeeks },
      1,
    )

  const toggle = (templateId: string) => {
    const days = new Map(draft.days)
    if (days.has(templateId)) {
      days.delete(templateId)
    } else {
      const taken = new Set(days.values())
      days.set(templateId, weekdays.find((day) => !taken.has(day)) ?? weekdays[0] ?? 1)
    }
    change({ days })
  }

  const save = async () => {
    setBusy(true)
    try {
      await savePlan(
        {
          level: draft.level,
          sessions,
          workWeeks: draft.workWeeks,
          startNextWeek: start === 'next',
        },
        plan.day,
      )
      navigate(running ? '/plan' : '/')
    } finally {
      setBusy(false)
    }
  }

  const addSet = async (setId: string) => {
    setBusy(true)
    try {
      await addStarterSet(setId)
      // The new workouts join the week with the default spread.
      setEdited(undefined)
    } finally {
      setBusy(false)
    }
  }

  const ordered = [...sessions].sort(
    (a, b) => weekdays.indexOf(a.day) - weekdays.indexOf(b.day),
  )

  return (
    <Screen
      title={running ? 'Ustawienia planu' : 'Włącz programowanie'}
      subtitle={
        running
          ? 'Zmiany obowiązują od razu, w bieżącym bloku'
          : 'Aplikacja sama rozpisze ciężary i powtórzenia na kolejne treningi'
      }
      back={{ to: '/plan', label: running ? 'Plan' : 'Treningi' }}
    >
      <Card title="Staż na siłowni">
        <Segmented
          label="Staż na siłowni"
          options={LEVEL_OPTIONS}
          value={draft.level}
          onChange={(level) => change({ level })}
        />
        <p className="mt-2 text-[13px] text-muted">
          Od stażu zależy, jak blisko granicy możliwości kończy się blok.
        </p>
      </Card>

      <Card title="Treningi w tygodniu">
        {plan.templateList.length === 0 ? (
          <>
            <p className="text-muted">
              Nie masz jeszcze swoich treningów. Wybierz gotowy zestaw; każdy trening możesz potem
              zmienić.
            </p>
            <ul className="mt-3 flex flex-col gap-2">
              {STARTER_SETS.map((set) => (
                <li key={set.id}>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void addSet(set.id)}
                    className="block min-h-14 w-full rounded-xl border border-border bg-surface-2 px-4 py-2 text-left disabled:opacity-50"
                  >
                    <span className="block text-base font-semibold">{set.name}</span>
                    <span className="block text-[13px] text-muted">{set.description}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <ul className="flex flex-col gap-4">
            {plan.templateList.map((template) => {
              const day = draft.days.get(template.id)
              const included = day !== undefined
              return (
                <li key={template.id}>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={included}
                    aria-label={`W planie: ${template.data.name}`}
                    onClick={() => toggle(template.id)}
                    className="flex min-h-12 w-full items-center justify-between gap-3 text-left"
                  >
                    <span className="text-base font-semibold">{template.data.name}</span>
                    <span
                      className={[
                        'shrink-0 rounded-full px-3 py-1 text-[13px]',
                        included ? 'bg-accent text-accent-contrast' : 'bg-surface-2 text-muted',
                      ].join(' ')}
                    >
                      {included ? 'w planie' : 'poza planem'}
                    </span>
                  </button>
                  {included ? (
                    <div
                      role="radiogroup"
                      aria-label={`Dzień: ${template.data.name}`}
                      className="mt-1 grid grid-cols-7 gap-1"
                    >
                      {weekdays.map((weekday) => {
                        const selected = weekday === day
                        return (
                          <button
                            key={weekday}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            aria-label={WEEKDAY_LONG[weekday]}
                            onClick={() =>
                              change({ days: new Map(draft.days).set(template.id, weekday) })
                            }
                            className={[
                              'min-h-12 rounded-xl text-[13px]',
                              selected
                                ? 'bg-accent font-semibold text-accent-contrast'
                                : 'border border-border bg-surface-2',
                            ].join(' ')}
                          >
                            {WEEKDAY_SHORT[weekday]}
                          </button>
                        )
                      })}
                    </div>
                  ) : null}
                </li>
              )
            })}
          </ul>
        )}
      </Card>

      <Card title="Długość bloku">
        <ChoiceChips
          label="Tygodnie pracy w bloku"
          choices={WORK_WEEKS}
          value={draft.workWeeks}
          clearable={false}
          onChange={(workWeeks) => change({ workWeeks: workWeeks ?? draft.workWeeks })}
        />
        <p className="mt-2 text-[13px] text-muted">
          Tygodnie pracy, po nich jeden tydzień lżejszy. Z tygodnia na tydzień zapas powtórzeń
          maleje, a po bloku wraca.
        </p>
      </Card>

      {running ? null : (
        <Card title="Początek">
          <Segmented
            label="Początek planu"
            options={START_OPTIONS}
            value={start}
            onChange={(value) => change({ start: value })}
          />
          <p className="mt-2 text-[13px] text-muted">
            Pierwszy tydzień bloku zaczyna się {formatDayLong(startDate)}.
          </p>
        </Card>
      )}

      {ordered.length > 0 ? (
        <Card title={running ? 'Ten tydzień' : 'Twój pierwszy tydzień'}>
          <ul className="flex flex-col gap-4">
            {ordered.map((session) => {
              const template = plan.templates.get(session.templateId)
              if (!template) {
                return null
              }
              return (
                <li key={session.templateId}>
                  <p className="mb-1 flex items-baseline justify-between gap-3">
                    <span className="text-base font-semibold">
                      {WEEKDAY_SHORT[session.day]} · {template.data.name}
                    </span>
                    <span className="tabular shrink-0 text-[13px] text-muted">
                      ~{plan.minutes(template.data)} min
                    </span>
                  </p>
                  <PrescriptionList
                    items={plan.preview(template.data, previewWeek)}
                    exercises={plan.exercises}
                  />
                </li>
              )
            })}
          </ul>
          <p className="mt-3 text-[13px] text-muted">
            Liczby wynikają z Twoich ostatnich treningów. Ćwiczenia bez historii zaczynają od
            dobrania ciężaru. Wszystko możesz zmienić przy wpisywaniu.
          </p>
        </Card>
      ) : null}

      <Button disabled={busy || sessions.length === 0} onClick={() => void save()}>
        {running ? 'Zapisz zmiany' : 'Zaczynamy'}
      </Button>
      {sessions.length === 0 && plan.templateList.length > 0 ? (
        <p className="text-center text-[13px] text-muted">Wybierz co najmniej jeden trening.</p>
      ) : null}

      {running ? (
        confirmOff ? (
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() => void disableProgramming().then(() => navigate('/plan'))}
          >
            Tak, wyłącz programowanie
          </Button>
        ) : (
          <Button variant="secondary" onClick={() => setConfirmOff(true)}>
            Wyłącz programowanie
          </Button>
        )
      ) : (
        <Link to="/plan" className="flex min-h-12 items-center justify-center text-base text-accent">
          Nie teraz
        </Link>
      )}
      {running ? (
        <p className="text-center text-[13px] text-muted">
          Po wyłączeniu aplikacja wraca do dziennika. Treningi i historia zostają.
        </p>
      ) : null}
    </Screen>
  )
}
