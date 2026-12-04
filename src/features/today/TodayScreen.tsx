import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import {
  backupStatus,
  startWorkout,
  today,
  useLastExport,
  useRunLogs,
  useSettings,
  useWorkoutLogs,
  useWorkoutTemplates,
} from '@/data'
import { startOfWeek } from '@/engine'
import { blockWeekLabel } from '@/features/plan/labels'
import { usePlan } from '@/features/plan/usePlan'
import { countDone } from '@/features/session/edit'
import {
  Card,
  List,
  Row,
  Screen,
  buttonClass,
  formatDay,
  formatDayLong,
  formatNumber,
  isStandalone,
  plural,
  pluralForm,
} from '@/ui'
import { PlannedToday } from './PlannedToday'

const DATE_FORMAT = new Intl.DateTimeFormat('pl-PL', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})

function formatToday(date: Date): string {
  const text = DATE_FORMAT.format(date)
  return text.charAt(0).toUpperCase() + text.slice(1)
}

const DAYS_FORMS = ['dzień', 'dni', 'dni'] as const

/**
 * The first tab. A new user is invited to build a plan; with programming on,
 * today's session leads; in journal mode the list of workouts to log does.
 * Everything else on the screen stays quiet (docs/04-ux-ui.md §6.1).
 */
export function TodayScreen() {
  const navigate = useNavigate()
  const plan = usePlan()
  const templates = useWorkoutTemplates()
  const logs = useWorkoutLogs()
  const runs = useRunLogs()
  const lastExport = useLastExport()
  const firstWeekday = useSettings()?.weekStart ?? 1
  const [starting, setStarting] = useState(false)
  const [now] = useState(() => Date.now())

  const { inProgress, lastDone, week, entries } = useMemo(() => {
    const weekStart = startOfWeek(today(), firstWeekday)
    const last = new Map<string, string>()
    let sessions = 0
    for (const log of logs ?? []) {
      if (log.data.status !== 'done') {
        continue
      }
      if (log.data.date >= weekStart) {
        sessions += 1
      }
      const key = log.data.templateId
      if (key && log.data.date > (last.get(key) ?? '')) {
        last.set(key, log.data.date)
      }
    }
    const weekRuns = (runs ?? []).filter(
      (run) => run.data.sport === 'run' && run.data.date >= weekStart,
    )
    return {
      inProgress: (logs ?? [])
        .filter((log) => log.data.status === 'in_progress')
        .sort((a, b) => b.data.loggedAt - a.data.loggedAt),
      lastDone: last,
      entries: (logs ?? []).length + (runs ?? []).length,
      week: {
        sessions,
        runs: weekRuns.length,
        distanceM: weekRuns.reduce((sum, run) => sum + (run.data.distanceM ?? 0), 0),
      },
    }
  }, [logs, runs, firstWeekday])

  // Until cloud sync exists, the phone holds the only copy of the data.
  const backup = lastExport
    ? backupStatus({ lastExportAt: lastExport.at, now, entries })
    : undefined

  const start = async (templateId?: string) => {
    setStarting(true)
    try {
      const id = await startWorkout({ templateId })
      navigate(`/trening/${encodeURIComponent(id)}`)
    } finally {
      setStarting(false)
    }
  }

  const sortedTemplates = [...(templates ?? [])]
    .filter((template) => !template.data.archived)
    .sort((a, b) => a.data.order - b.data.order || a.data.name.localeCompare(b.data.name, 'pl'))

  const block = plan?.block?.data
  const planWeek = plan?.week
  // A plan that starts next week leaves this one to the journal.
  const programmed = block !== undefined && planWeek !== undefined
  // Sessions of the plan show their own "continue" button.
  const plannedIds = new Set(
    plan && planWeek ? plan.sessions(planWeek).map((session) => session.logId) : [],
  )
  const otherInProgress = inProgress.filter((log) => !plannedIds.has(log.id))
  const inPlan = new Set(block?.sessions.map((session) => session.templateId))
  const listed = programmed
    ? sortedTemplates.filter((template) => !inPlan.has(template.id))
    : sortedTemplates
  const eyebrow = [formatToday(new Date()), block && planWeek ? blockWeekLabel(block, planWeek) : '']
    .filter(Boolean)
    .join(' · ')

  if (plan?.empty) {
    return (
      <Screen title="Dziś" eyebrow={eyebrow}>
        <section aria-label="Zbudujmy Twój plan" className="rounded-3xl bg-accent-soft p-5">
          <h2 className="text-title-sm">Zbudujmy Twój plan</h2>
          <p className="mt-2 text-body text-muted">
            Odpowiedz na kilka pytań. To około minuty, a aplikacja ułoży Twój tydzień treningów i
            będzie sama rozpisywać ciężary i powtórzenia.
          </p>
          <Link to="/start" className={buttonClass('primary', 'mt-5 w-full')}>
            Zaczynamy
          </Link>
        </section>
        <Card title="Albo zacznij inaczej" plain>
          <List>
            <Row
              title="Mam własny plan"
              detail="Ułożę treningi sam i będę je wpisywać"
              to="/plan/trening/nowy"
            />
            <Row
              title="Wczytaj kopię danych"
              detail="Przenieś wpisy z innego telefonu"
              to="/profil"
            />
            <Row title="Wpisz bieg lub cardio" to="/bieg/nowy" />
          </List>
        </Card>
        {isStandalone() ? null : <InstallHint />}
      </Screen>
    )
  }

  return (
    <Screen title="Dziś" eyebrow={eyebrow}>
      {plan && planWeek ? (
        <PlannedToday
          plan={plan}
          week={planWeek}
          progress={new Map(inProgress.map((log) => [log.id, countDone(log.data)]))}
        />
      ) : null}

      {plan && block && !planWeek && plan.day < block.startDate ? (
        <section className="rounded-3xl bg-accent-soft p-5">
          <h2 className="text-title-sm">Plan rusza wkrótce</h2>
          <p className="mt-1 text-sub text-muted">
            Pierwszy tydzień bloku zaczyna się {formatDayLong(block.startDate)}. Do tego czasu
            wpisujesz treningi jak w dzienniku.
          </p>
        </section>
      ) : null}

      {otherInProgress.length > 0 ? (
        <div className="flex flex-col gap-2">
          {otherInProgress.map((log) => {
            const progress = countDone(log.data)
            return (
              <Link
                key={log.id}
                to={`/trening/${encodeURIComponent(log.id)}`}
                className={buttonClass('primary', 'justify-between gap-3')}
              >
                <span>Kontynuuj: {log.data.title}</span>
                <span className="tabular shrink-0 text-sub font-normal">
                  {progress.done} z {progress.total} serii
                </span>
              </Link>
            )
          })}
        </div>
      ) : null}

      <Card title={programmed ? 'Poza planem' : 'Wpisz trening'} prominent={!programmed} plain>
        <List>
          {listed.map((template) => {
            const last = lastDone.get(template.id)
            return (
              <Row
                key={template.id}
                title={<span className="font-semibold">{template.data.name}</span>}
                value={last ? `ostatnio ${formatDay(last)}` : 'jeszcze nie robiony'}
                disabled={starting}
                onClick={() => void start(template.id)}
              />
            )
          })}
          <Row title="Inny trening" disabled={starting} onClick={() => void start()} />
          <Row title="Bieg lub cardio" to="/bieg/nowy" />
        </List>
      </Card>

      {plan && !block && sortedTemplates.length > 0 ? (
        <Card title="Programowanie" plain>
          <List>
            <Row
              title="Niech aplikacja rozpisuje ciężary"
              detail="Na podstawie Twoich wyników, z wyjaśnieniem każdej decyzji"
              to="/plan/programowanie"
            />
          </List>
        </Card>
      ) : null}

      <Card title="Ten tydzień" plain>
        <dl className="grid grid-cols-3 gap-2 px-1">
          <Stat value={String(week.sessions)} label={pluralForm(week.sessions, STRENGTH_FORMS)} />
          <Stat value={String(week.runs)} label={pluralForm(week.runs, RUN_FORMS)} />
          <Stat value={formatNumber(week.distanceM / 1000)} label="km biegu" />
        </dl>
      </Card>

      {backup?.due ? (
        <Card title="Kopia danych" plain>
          <List>
            <Row
              title="Zrób kopię danych"
              detail={
                backup.daysSince === undefined
                  ? 'Twoje wpisy są tylko w tym telefonie i nie mają jeszcze kopii.'
                  : `Ostatnia kopia: ${plural(backup.daysSince, DAYS_FORMS)} temu.`
              }
              to="/profil"
            />
          </List>
        </Card>
      ) : null}

      {isStandalone() ? null : <InstallHint />}
    </Screen>
  )
}

const STRENGTH_FORMS = ['trening', 'treningi', 'treningów'] as const
const RUN_FORMS = ['bieg', 'biegi', 'biegów'] as const

/** A number that is the content, with a small label under it. */
function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-col">
      <dd className="tabular text-title-sm">{value}</dd>
      <dt className="text-caption text-muted">{label}</dt>
    </div>
  )
}

function InstallHint() {
  return (
    <p className="px-1 text-caption text-faint">
      Aby zainstalować aplikację, w Safari wybierz Udostępnij, a potem „Do ekranu początkowego”.
      Zainstalowana działa bez sieci i trzyma dane osobno od przeglądarki, więc treningi wpisuj już
      po instalacji.
    </p>
  )
}
