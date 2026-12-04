import { useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { CATALOG_EXERCISES } from '@/catalog'
import { adoptGeneratedPlan } from '@/data'
import {
  MUSCLE_GROUPS,
  type Equipment,
  type Goal,
  type Level,
  type MuscleGroup,
  type Weekday,
} from '@/domain'
import { addDays, dateInWeek, generatePlan, startOfWeek, type PlanAnswers } from '@/engine'
import { MUSCLE_LABELS } from '@/features/exercises/labels'
import { WEEKDAY_LONG, WEEKDAY_SHORT, weekdaysFrom } from '@/features/plan/labels'
import { usePlan, type Plan } from '@/features/plan/usePlan'
import { Button, CheckIcon, Segmented, Steps, formatDayLong } from '@/ui'
import { SPLIT_NAMES, planReasons, sessionsPerWeek } from './planText'

const CATALOG_NAMES = new Map(CATALOG_EXERCISES.map((exercise) => [exercise.id, exercise.name]))

type Draft = {
  goal: Goal
  level: Level
  days: Weekday[]
  sessionMinutes: number
  place: 'gym' | 'home'
  dumbbells: boolean
  pullupBar: boolean
  priority: MuscleGroup[]
  runsPerWeek: number
  start?: 'this' | 'next'
}

function initialDraft(plan: Plan): Draft {
  const equipment = plan.profile.equipment
  const days = plan.block?.data.sessions.map((session) => session.day)
  return {
    goal: plan.profile.goal ?? 'physique',
    level: plan.profile.strengthLevel,
    days: days && days.length >= 2 ? [...new Set(days)] : [1, 2, 4, 5],
    sessionMinutes: plan.profile.maxSessionMin ?? 60,
    place: equipment && !equipment.includes('gym') ? 'home' : 'gym',
    dumbbells: equipment ? equipment.includes('dumbbells') : true,
    pullupBar: equipment?.includes('pullup_bar') ?? false,
    priority: plan.profile.priorityMuscles,
    runsPerWeek: plan.profile.runsPerWeek ?? 0,
  }
}

function toAnswers(draft: Draft, weekdays: Weekday[]): PlanAnswers {
  const equipment: Equipment[] =
    draft.place === 'gym'
      ? ['gym']
      : [...(draft.dumbbells ? (['dumbbells'] as const) : []), ...(draft.pullupBar ? (['pullup_bar'] as const) : [])]
  return {
    goal: draft.goal,
    level: draft.level,
    days: weekdays.filter((day) => draft.days.includes(day)),
    sessionMinutes: draft.sessionMinutes,
    equipment,
    priority: draft.priority,
    runsPerWeek: draft.runsPerWeek,
  }
}

type OptionProps = {
  title: string
  detail?: string
  selected: boolean
  onSelect: () => void
  role?: 'radio' | 'checkbox'
}

/** A large answer: its name, one line of explanation and a mark when chosen. */
function Option({ title, detail, selected, onSelect, role = 'radio' }: OptionProps) {
  return (
    <button
      type="button"
      role={role}
      aria-checked={selected}
      onClick={onSelect}
      className={[
        'flex min-h-16 w-full items-center gap-3 rounded-2xl px-4 py-3 text-left transition-colors',
        selected ? 'bg-accent-soft ring-2 ring-accent ring-inset' : 'bg-surface',
      ].join(' ')}
    >
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-body font-semibold">{title}</span>
        {detail ? <span className="text-sub text-muted">{detail}</span> : null}
      </span>
      <span
        aria-hidden
        className={[
          'flex size-6 shrink-0 items-center justify-center rounded-full',
          selected ? 'bg-accent text-accent-contrast' : 'bg-surface-2 text-transparent',
        ].join(' ')}
      >
        <CheckIcon size={16} />
      </span>
    </button>
  )
}

type Step = {
  question: string
  hint?: string
  /** Why the step cannot be left yet, if it cannot. */
  problem?: string
  body: ReactNode
}

/**
 * The starting interview: one question per screen with a sensible answer
 * already chosen, then the finished plan to accept (docs/04-ux-ui.md §3.14).
 */
export function StartScreen() {
  const plan = usePlan()
  if (!plan) {
    return null
  }
  return <Interview plan={plan} />
}

function Interview({ plan }: { plan: Plan }) {
  const navigate = useNavigate()
  const [draft, setDraft] = useState<Draft>(() => initialDraft(plan))
  const [index, setIndex] = useState(0)
  const [busy, setBusy] = useState(false)
  const change = (patch: Partial<Draft>) => setDraft((current) => ({ ...current, ...patch }))
  const weekdays = weekdaysFrom(plan.settings.weekStart)

  const answers = useMemo(() => toAnswers(draft, weekdays), [draft, weekdays])
  const generated = useMemo(
    () => (answers.days.length >= 2 && answers.days.length <= 6 ? generatePlan(answers) : undefined),
    [answers],
  )

  const toggleDay = (day: Weekday) =>
    change({
      days: draft.days.includes(day)
        ? draft.days.filter((item) => item !== day)
        : [...draft.days, day],
    })
  const togglePriority = (muscle: MuscleGroup) => {
    if (draft.priority.includes(muscle)) {
      change({ priority: draft.priority.filter((item) => item !== muscle) })
    } else if (draft.priority.length < 3) {
      change({ priority: [...draft.priority, muscle] })
    }
  }

  const steps: Step[] = [
    {
      question: 'Na czym Ci zależy?',
      hint: 'Od celu zależą zakresy powtórzeń i ilość pracy.',
      body: (
        <div role="radiogroup" aria-label="Cel" className="flex flex-col gap-2">
          <Option
            title="Sylwetka"
            detail="Masa mięśniowa i proporcje. Średnie zakresy powtórzeń."
            selected={draft.goal === 'physique'}
            onSelect={() => change({ goal: 'physique' })}
          />
          <Option
            title="Siła"
            detail="Większe ciężary w głównych bojach, mniej powtórzeń."
            selected={draft.goal === 'strength'}
            onSelect={() => change({ goal: 'strength' })}
          />
          <Option
            title="Ogólna forma"
            detail="Sprawność i zdrowie. Trochę mniej serii, więcej powtórzeń."
            selected={draft.goal === 'fitness'}
            onSelect={() => change({ goal: 'fitness' })}
          />
        </div>
      ),
    },
    {
      question: 'Jak długo trenujesz na siłowni?',
      hint: 'Chodzi o regularny trening, bez dłuższych przerw.',
      body: (
        <div role="radiogroup" aria-label="Staż" className="flex flex-col gap-2">
          <Option
            title="Początkujący"
            detail="Krócej niż rok. Mniej serii, większy zapas."
            selected={draft.level === 'beginner'}
            onSelect={() => change({ level: 'beginner' })}
          />
          <Option
            title="Średni"
            detail="Od roku do trzech lat."
            selected={draft.level === 'intermediate'}
            onSelect={() => change({ level: 'intermediate' })}
          />
          <Option
            title="Zaawansowany"
            detail="Ponad trzy lata. Więcej serii, bliżej granicy."
            selected={draft.level === 'advanced'}
            onSelect={() => change({ level: 'advanced' })}
          />
        </div>
      ),
    },
    {
      question: 'W które dni chcesz trenować siłowo?',
      hint: 'Od liczby dni zależy podział tygodnia. Dni zmienisz później jednym dotknięciem.',
      problem:
        draft.days.length < 2
          ? 'Wybierz co najmniej dwa dni.'
          : draft.days.length > 6
            ? 'Zostaw co najmniej jeden dzień wolny.'
            : undefined,
      body: (
        <>
          <div role="group" aria-label="Dni treningowe" className="grid grid-cols-7 gap-1.5">
            {weekdays.map((day) => {
              const selected = draft.days.includes(day)
              return (
                <button
                  key={day}
                  type="button"
                  role="checkbox"
                  aria-checked={selected}
                  aria-label={WEEKDAY_LONG[day]}
                  onClick={() => toggleDay(day)}
                  className={[
                    'min-h-14 rounded-xl text-sub transition-colors',
                    selected ? 'bg-accent font-semibold text-accent-contrast' : 'bg-surface text-muted',
                  ].join(' ')}
                >
                  {WEEKDAY_SHORT[day]}
                </button>
              )
            })}
          </div>
          {generated ? (
            <p className="mt-4 text-sub text-muted">
              {sessionsPerWeek(answers.days.length)} → podział{' '}
              <span className="font-semibold text-text">{SPLIT_NAMES[generated.split]}</span>
            </p>
          ) : null}
        </>
      ),
    },
    {
      question: 'Ile czasu masz na trening?',
      hint: 'Razem z rozgrzewką. Plan zmieści się w tym czasie.',
      body: (
        <div role="radiogroup" aria-label="Czas na trening" className="grid grid-cols-2 gap-2">
          {[45, 60, 75, 90].map((minutes) => {
            const selected = draft.sessionMinutes === minutes
            return (
              <button
                key={minutes}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => change({ sessionMinutes: minutes })}
                className={[
                  'tabular flex min-h-20 flex-col items-center justify-center rounded-2xl transition-colors',
                  selected ? 'bg-accent-soft ring-2 ring-accent ring-inset' : 'bg-surface',
                ].join(' ')}
              >
                <span className="text-title-sm">{minutes}</span>
                <span className="text-caption text-muted">min</span>
              </button>
            )
          })}
        </div>
      ),
    },
    {
      question: 'Gdzie trenujesz?',
      hint: 'Aplikacja dobierze ćwiczenia do sprzętu, który masz.',
      body: (
        <div className="flex flex-col gap-2">
          <div role="radiogroup" aria-label="Miejsce treningu" className="flex flex-col gap-2">
            <Option
              title="Na siłowni"
              detail="Sztangi, hantle, maszyny i wyciągi."
              selected={draft.place === 'gym'}
              onSelect={() => change({ place: 'gym' })}
            />
            <Option
              title="W domu"
              detail="Zaznacz niżej, co masz."
              selected={draft.place === 'home'}
              onSelect={() => change({ place: 'home' })}
            />
          </div>
          {draft.place === 'home' ? (
            <div role="group" aria-label="Sprzęt w domu" className="mt-3 flex flex-col gap-2">
              <Option
                role="checkbox"
                title="Hantle i ławka"
                selected={draft.dumbbells}
                onSelect={() => change({ dumbbells: !draft.dumbbells })}
              />
              <Option
                role="checkbox"
                title="Drążek do podciągania"
                selected={draft.pullupBar}
                onSelect={() => change({ pullupBar: !draft.pullupBar })}
              />
              {!draft.dumbbells && !draft.pullupBar ? (
                <p className="text-sub text-muted">Plan oprze się na ćwiczeniach z masą ciała.</p>
              ) : null}
            </div>
          ) : null}
        </div>
      ),
    },
    {
      question: 'Które partie są dla Ciebie najważniejsze?',
      hint: 'Najwyżej trzy. Dostaną więcej serii w tygodniu. Możesz nie wybierać żadnej.',
      body: (
        <div role="group" aria-label="Partie priorytetowe" className="grid grid-cols-2 gap-2">
          {MUSCLE_GROUPS.map((muscle) => {
            const selected = draft.priority.includes(muscle)
            return (
              <button
                key={muscle}
                type="button"
                role="checkbox"
                aria-checked={selected}
                disabled={!selected && draft.priority.length >= 3}
                onClick={() => togglePriority(muscle)}
                className={[
                  'min-h-12 rounded-xl px-3 text-body transition-colors disabled:opacity-40',
                  selected ? 'bg-accent font-semibold text-accent-contrast' : 'bg-surface',
                ].join(' ')}
              >
                {MUSCLE_LABELS[muscle]}
              </button>
            )
          })}
        </div>
      ),
    },
    {
      question: 'Ile razy w tygodniu biegasz?',
      hint: 'Przy częstszym bieganiu nogi dostają mniej serii. Plan biegowy dojdzie w kolejnej wersji.',
      body: (
        <div role="radiogroup" aria-label="Bieganie" className="flex flex-col gap-2">
          {(
            [
              [0, 'Nie biegam'],
              [2, '1–2 razy'],
              [3, '3 razy'],
              [4, '4 razy lub więcej'],
            ] as const
          ).map(([runs, title]) => (
            <Option
              key={runs}
              title={title}
              selected={draft.runsPerWeek === runs || (runs === 4 && draft.runsPerWeek > 4)}
              onSelect={() => change({ runsPerWeek: runs })}
            />
          ))}
        </div>
      ),
    },
  ]

  const total = steps.length
  const step = steps[index]
  const onSummary = index >= total

  // A new plan starts next week when none of its days is still ahead this week.
  const thisWeek = startOfWeek(plan.day, plan.settings.weekStart)
  const anyDayLeft = answers.days.some((day) => dateInWeek(thisWeek, day) >= plan.day)
  const start = draft.start ?? (anyDayLeft ? 'this' : 'next')
  const startDate = start === 'next' ? addDays(thisWeek, 7) : thisWeek

  const accept = async () => {
    if (!generated) {
      return
    }
    setBusy(true)
    try {
      await adoptGeneratedPlan({ answers, plan: generated, startNextWeek: start === 'next' }, plan.day)
      navigate('/')
    } finally {
      setBusy(false)
    }
  }

  const frame = 'mx-auto flex min-h-full w-full max-w-xl flex-col px-4 pt-[max(0.75rem,env(safe-area-inset-top))]'
  const footer =
    'sticky bottom-0 -mx-4 mt-auto flex flex-col gap-2 bg-bg px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3'

  if (onSummary && generated) {
    return (
      <div className={frame}>
        <button
          type="button"
          onClick={() => setIndex(total - 1)}
          className="-ml-1 min-h-11 self-start text-body text-accent"
        >
          ‹ Zmień odpowiedzi
        </button>
        <p className="mt-2 text-caption font-medium text-muted">Twój plan</p>
        <h1 className="text-title">{SPLIT_NAMES[generated.split]}</h1>
        <p className="mt-1 text-sub text-muted">{sessionsPerWeek(generated.sessions.length)}</p>

        <ol aria-label="Tydzień" className="mt-6 grid grid-cols-7 gap-1">
          {weekdays.map((day) => {
            const session = generated.sessions.find((item) => item.day === day)
            return (
              <li
                key={day}
                className={[
                  'flex min-h-14 flex-col items-center justify-center rounded-xl',
                  session ? 'bg-accent-soft' : '',
                ].join(' ')}
              >
                <span className={`text-caption ${session ? 'font-semibold text-text' : 'text-faint'}`}>
                  {WEEKDAY_SHORT[day]}
                </span>
                <span className={`text-caption ${session ? 'text-accent' : 'text-faint'}`}>
                  {session ? '●' : '·'}
                </span>
              </li>
            )
          })}
        </ol>

        <section className="mt-7 flex flex-col gap-2">
          <h2 className="text-headline">Dlaczego taki plan</h2>
          <ul className="flex flex-col gap-2 text-sub text-muted">
            {planReasons(answers, generated).map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        </section>

        <div className="mt-7 flex flex-col gap-5">
          {generated.sessions.map((session) => (
            <section key={session.name} aria-label={session.name} className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between gap-3 px-1">
                <h2 className="text-headline">{session.name}</h2>
                <span className="tabular shrink-0 text-caption text-muted">
                  {WEEKDAY_LONG[session.day]} · ~{session.minutes} min
                </span>
              </div>
              <ul className="divide-y divide-border rounded-2xl bg-surface">
                {session.slots.map((slot) => (
                  <li key={slot.exerciseId} className="flex items-baseline justify-between gap-3 px-4 py-3">
                    <span className="min-w-0 text-body [overflow-wrap:anywhere]">
                      {CATALOG_NAMES.get(slot.exerciseId) ?? 'Ćwiczenie'}
                    </span>
                    <span className="tabular shrink-0 text-sub text-muted">
                      {slot.sets} × {slot.range[0]}–{slot.range[1]}
                      {slot.range[1] > 25 ? ' s' : ''}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <section className="mt-7 flex flex-col gap-2">
          <h2 className="px-1 text-caption font-semibold text-muted">Początek</h2>
          <Segmented
            label="Początek planu"
            options={[
              { value: 'this', label: 'Ten tydzień' },
              { value: 'next', label: 'Następny tydzień' },
            ]}
            value={start}
            onChange={(value) => change({ start: value })}
          />
          <p className="px-1 text-sub text-muted">
            Pierwszy tydzień zaczyna się {formatDayLong(startDate)}. Na pierwszym treningu sam
            dobierasz ciężary, od drugiego prowadzi Cię aplikacja. Każde ćwiczenie, liczbę serii i
            dni zmienisz potem ręcznie.
          </p>
        </section>

        <div className={footer}>
          <Button disabled={busy} onClick={() => void accept()}>
            Zaczynam ten plan
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className={frame}>
      <div className="flex min-h-11 items-center justify-between">
        {index === 0 ? (
          <Link to="/" className="-ml-1 flex min-h-11 items-center text-body text-accent">
            ‹ Zamknij
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => setIndex(index - 1)}
            className="-ml-1 min-h-11 text-body text-accent"
          >
            ‹ Wstecz
          </button>
        )}
        <span className="tabular text-caption text-muted">
          {index + 1} z {total}
        </span>
      </div>
      <Steps current={index + 1} total={total} label="Postęp wywiadu" />

      <h1 className="mt-7 text-title-sm">{step?.question}</h1>
      {step?.hint ? <p className="mt-2 text-sub text-muted">{step.hint}</p> : null}
      <div className="mt-6 pb-4">{step?.body}</div>

      <div className={footer}>
        {step?.problem ? (
          <p role="status" className="text-center text-sub text-warning">
            {step.problem}
          </p>
        ) : null}
        <Button disabled={step?.problem !== undefined} onClick={() => setIndex(index + 1)}>
          {index === total - 1 ? 'Pokaż mój plan' : 'Dalej'}
        </Button>
      </div>
    </div>
  )
}
