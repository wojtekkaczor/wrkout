import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import {
  deleteWorkout,
  saveWorkout,
  today,
  useExercisePrefs,
  useExercises,
  useSettings,
  useWorkoutLog,
  useWorkoutLogs,
} from '@/data'
import { defaultSettings, type Exercise, type LoggedExercise, type WorkoutLog } from '@/domain'
import { calibrationWeight, draftSets, exerciseHistory, incrementFor } from '@/engine'
import { ExercisePicker } from '@/features/exercises/ExercisePicker'
import { ExercisePrefsSheet } from '@/features/exercises/ExercisePrefsSheet'
import { TIER_LABELS } from '@/features/exercises/labels'
import {
  Button,
  Card,
  CheckIcon,
  ChoiceChips,
  Screen,
  Sheet,
  describeSets,
  formatDay,
  formatDayLong,
  formatKg,
  formatNumber,
  formatWeight,
} from '@/ui'
import {
  addExercise,
  addSet,
  countDone,
  markAllDone,
  markExerciseDone,
  moveExercise,
  removeExercise,
  removeSet,
  replaceExercise,
  saveSet,
  setExerciseRir,
  setRemainingWeight,
  toggleSet,
} from './edit'
import { FinishSheet } from './FinishSheet'
import { reasonText } from './reasonText'
import { SetSheet } from './SetSheet'

const RIR_CHOICES = [0, 1, 2, 3, 4].map((value) => ({
  value,
  label: value === 4 ? '4+' : String(value),
}))

type Panel =
  | { kind: 'set'; exercise: number; set: number }
  | { kind: 'exercise'; exercise: number }
  | { kind: 'prefs'; exercise: number }
  | { kind: 'pick'; replace?: number }
  | { kind: 'menu' }
  | { kind: 'finish' }

const cellClass = 'tabular min-h-13 rounded-xl bg-surface-2 px-2 text-headline transition-colors'

/**
 * Logging a workout, live between sets or afterwards: the same screen.
 * Every change is saved immediately (FR-STR-6); there is no timer (ADR-8).
 */
export function SessionScreen() {
  const { logId = '' } = useParams()
  const navigate = useNavigate()
  const loaded = useWorkoutLog(logId)
  const exerciseDocs = useExercises()
  const allLogs = useWorkoutLogs()
  const settings = useSettings() ?? defaultSettings
  const prefs = useExercisePrefs()
  const [panel, setPanel] = useState<Panel>()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [explained, setExplained] = useState<number>()

  const exercises = useMemo(
    () => new Map<string, Exercise>((exerciseDocs ?? []).map((doc) => [doc.id, doc.data])),
    [exerciseDocs],
  )
  // "Last time" never includes the workout being edited.
  const earlier = useMemo(
    () => (allLogs ?? []).filter((log) => log.id !== logId && log.data.status === 'done'),
    [allLogs, logId],
  )

  const back = { to: '/', label: 'Dziś' }
  if (!loaded || !exerciseDocs || !allLogs) {
    return <Screen title="Trening" back={back}>{null}</Screen>
  }
  if (!loaded.doc) {
    return (
      <Screen title="Trening" back={back}>
        <Card title="Nie znaleziono">
          <p className="text-muted">Ten trening nie istnieje albo został usunięty.</p>
        </Card>
      </Screen>
    )
  }

  const log = loaded.doc.data
  const save = (next: WorkoutLog) => void saveWorkout(logId, next)
  const close = () => setPanel(undefined)
  const progress = countDone(log)
  const finished = log.status === 'done'
  // A session of the plan carries the engine's prescription; the journal repeats last time.
  const planned = log.exercises.some((exercise) => exercise.prescription !== undefined)

  /** After the first set of a new exercise: the weight for the sets that remain. */
  const calibration = (logged: LoggedExercise, exercise: Exercise | undefined) => {
    const [first] = logged.sets
    if (
      logged.prescription?.reason.code !== 'CALIBRATE' ||
      !logged.range ||
      !first?.done ||
      first.weightKg === undefined ||
      first.reps === undefined
    ) {
      return undefined
    }
    const weightKg = calibrationWeight({
      weightKg: first.weightKg,
      reps: first.reps,
      range: logged.range,
      targetRir: logged.targetRir ?? 2,
      rir: first.rir ?? logged.rir,
      increment: incrementFor(logged.exerciseId, exercise, prefs ?? new Map(), settings.increments),
    })
    const open = logged.sets.filter((set) => !set.done)
    if (weightKg === undefined || open.length === 0 || open.every((set) => set.weightKg === weightKg)) {
      return undefined
    }
    return weightKg
  }

  const newExercise = (exerciseId: string): LoggedExercise => {
    const exercise = exercises.get(exerciseId)
    const logged: LoggedExercise = {
      exerciseId,
      sets: draftSets(exerciseId, earlier, { sets: 3, timed: exercise?.measure === 'time' }),
    }
    if (exercise) {
      logged.tier = exercise.tier
    }
    return logged
  }

  const defaultStep = (exercise: Exercise | undefined) =>
    settings.increments[exercise?.incrementKind ?? 'barbell']

  const active =
    panel?.kind === 'set' || panel?.kind === 'exercise' || panel?.kind === 'prefs'
      ? log.exercises[panel.exercise]
      : undefined
  const activeExercise = active ? exercises.get(active.exerciseId) : undefined
  const activeName = activeExercise?.name ?? 'Ćwiczenie'

  return (
    <Screen
      title={log.title}
      subtitle={[
        log.date === today() ? 'dziś' : formatDayLong(log.date),
        `${progress.done} z ${progress.total} serii`,
      ].join(' · ')}
      back={finished ? { to: `/postepy/trening/${encodeURIComponent(logId)}`, label: 'Trening' } : back}
    >
      <div className="sticky top-0 z-10 -mx-4 -my-3 bg-bg px-4 py-3">
        <div
          role="progressbar"
          aria-label="Postęp treningu"
          aria-valuemin={0}
          aria-valuemax={progress.total}
          aria-valuenow={progress.done}
          className="h-1.5 overflow-hidden rounded-full bg-surface-2"
        >
          <div
            className={[
              'h-full rounded-full transition-[width] duration-200',
              progress.total > 0 && progress.done === progress.total ? 'bg-success' : 'bg-accent',
            ].join(' ')}
            style={{ width: `${progress.total > 0 ? (progress.done / progress.total) * 100 : 0}%` }}
          />
        </div>
      </div>

      {progress.done === 0 && progress.total > 0 ? (
        <Button variant="secondary" onClick={() => save(markAllDone(log))}>
          {planned ? 'Wszystko zgodnie z planem' : 'Wszystko jak ostatnio'}
        </Button>
      ) : null}

      <div className="flex flex-col gap-3">
        {log.exercises.map((logged, exerciseIndex) => {
          const exercise = exercises.get(logged.exerciseId)
          const name = exercise?.name ?? 'Nieznane ćwiczenie'
          const timed = exercise?.measure === 'time'
          const last = exerciseHistory(earlier, logged.exerciseId).at(-1)
          const note = prefs?.get(logged.exerciseId)?.note
          const reason = logged.prescription?.reason
          const why = reason ? reasonText(reason, { timed }) : ''
          const suggested = calibration(logged, exercise)
          const traits = [
            logged.tier ? TIER_LABELS[logged.tier] : undefined,
            logged.tempo ? `tempo ${logged.tempo}` : undefined,
            exercise?.unilateral ? 'na stronę' : undefined,
            logged.targetRir !== undefined ? `cel: zapas ${logged.targetRir}` : undefined,
          ].filter(Boolean)
          const allDone = logged.sets.length > 0 && logged.sets.every((set) => set.done)
          return (
            <section
              key={`${logged.exerciseId}-${exerciseIndex}`}
              aria-label={name}
              className="rounded-2xl bg-surface p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-body font-semibold [overflow-wrap:anywhere]">{name}</h2>
                  {traits.length > 0 ? (
                    <p className="text-caption text-muted">{traits.join(' · ')}</p>
                  ) : null}
                  <p className="tabular text-caption text-muted">
                    {last
                      ? `Ostatnio (${formatDay(last.date)}): ${describeSets(last.sets)}`
                      : 'Pierwszy raz: wpisz ciężar i powtórzenia'}
                  </p>
                  {note ? (
                    <p className="text-caption [overflow-wrap:anywhere]">Notatka: {note}</p>
                  ) : null}
                  {why ? (
                    explained === exerciseIndex ? (
                      <p className="mt-1 text-sub [overflow-wrap:anywhere]">{why}</p>
                    ) : (
                      <button
                        type="button"
                        aria-label={`Dlaczego: ${name}`}
                        onClick={() => setExplained(exerciseIndex)}
                        className="-my-1 min-h-10 text-caption font-medium text-accent"
                      >
                        Dlaczego?
                      </button>
                    )
                  ) : null}
                </div>
                <button
                  type="button"
                  aria-label={`Więcej: ${name}`}
                  onClick={() => setPanel({ kind: 'exercise', exercise: exerciseIndex })}
                  className="-mr-2 -mt-2 min-h-12 min-w-12 shrink-0 text-headline text-faint"
                >
                  ⋯
                </button>
              </div>

              <div
                aria-hidden
                className="mt-3 grid grid-cols-[1.25rem_1fr_1fr_3.5rem] gap-2 text-center text-caption text-faint"
              >
                <span />
                <span>ciężar</span>
                <span>{timed ? 'czas' : 'powtórzenia'}</span>
                <span />
              </div>
              <ol className="mt-1 flex flex-col gap-1.5">
                {logged.sets.map((set, setIndex) => {
                  const amount = timed ? set.durationSec : set.reps
                  const open = () => setPanel({ kind: 'set', exercise: exerciseIndex, set: setIndex })
                  const cell = [cellClass, set.done ? 'text-muted' : ''].join(' ')
                  return (
                    <li
                      key={setIndex}
                      className="grid grid-cols-[1.25rem_1fr_1fr_3.5rem] items-center gap-2"
                    >
                      <span className="tabular text-center text-caption text-faint">{setIndex + 1}</span>
                      <button
                        type="button"
                        aria-label={`Seria ${setIndex + 1}: ciężar`}
                        onClick={open}
                        className={cell}
                      >
                        {set.weightKg === undefined ? (
                          <span className="font-normal text-faint">— kg</span>
                        ) : (
                          <>
                            {formatWeight(set.weightKg)}
                            <span className="text-caption font-normal text-muted"> kg</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        aria-label={`Seria ${setIndex + 1}: ${timed ? 'czas' : 'powtórzenia'}`}
                        onClick={open}
                        className={cell}
                      >
                        {amount === undefined ? (
                          <span className="font-normal text-faint">—</span>
                        ) : timed ? (
                          <>
                            {formatNumber(amount)}
                            <span className="text-caption font-normal text-muted"> s</span>
                          </>
                        ) : (
                          amount
                        )}
                      </button>
                      <button
                        type="button"
                        aria-label={`Seria ${setIndex + 1}: zrobiona`}
                        aria-pressed={set.done}
                        onClick={() => save(toggleSet(log, exerciseIndex, setIndex))}
                        className={[
                          'flex min-h-13 items-center justify-center rounded-xl transition-colors',
                          set.done ? 'bg-success text-accent-contrast' : 'bg-surface-2 text-faint',
                        ].join(' ')}
                      >
                        {set.done ? (
                          <CheckIcon size={24} />
                        ) : (
                          <span className="size-5 rounded-full border-2 border-current" />
                        )}
                      </button>
                    </li>
                  )
                })}
              </ol>

              {suggested !== undefined ? (
                <div className="mt-2 flex items-center justify-between gap-3 rounded-xl bg-accent-soft px-3 py-1">
                  <p className="tabular text-sub">Na kolejne serie: {formatKg(suggested)}</p>
                  <button
                    type="button"
                    onClick={() => save(setRemainingWeight(log, exerciseIndex, suggested))}
                    className="min-h-10 shrink-0 px-2 text-body font-semibold text-accent"
                  >
                    Ustaw
                  </button>
                </div>
              ) : null}

              <div className="mt-1 flex gap-2">
                <button
                  type="button"
                  onClick={() => save(addSet(log, exerciseIndex))}
                  className="min-h-11 flex-1 rounded-xl text-sub text-muted"
                >
                  + seria
                </button>
                {allDone ? null : (
                  <button
                    type="button"
                    onClick={() => save(markExerciseDone(log, exerciseIndex))}
                    className="min-h-11 flex-1 rounded-xl text-sub font-semibold text-accent"
                  >
                    ✓ wszystkie serie
                  </button>
                )}
              </div>

              <div className="mt-1 flex items-center gap-3 border-t border-border pt-3">
                <span className="text-caption text-muted">Zapas</span>
                <ChoiceChips
                  label={`Zapas: ${name}`}
                  choices={RIR_CHOICES}
                  value={logged.rir === undefined ? undefined : Math.min(logged.rir, 4)}
                  onChange={(rir) => save(setExerciseRir(log, exerciseIndex, rir))}
                />
              </div>
            </section>
          )
        })}
      </div>

      <div className="flex gap-2">
        <Button variant="secondary" className="flex-1" onClick={() => setPanel({ kind: 'pick' })}>
          Dodaj ćwiczenie
        </Button>
        <Button variant="secondary" className="flex-1" onClick={() => setPanel({ kind: 'menu' })}>
          Data i inne
        </Button>
      </div>

      <div className="sticky bottom-0 z-10 -mx-4 -mt-3 bg-bg px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
        <Button className="w-full" onClick={() => setPanel({ kind: 'finish' })}>
          {finished ? 'Zapisz zmiany' : 'Zakończ'}
        </Button>
      </div>

      {panel?.kind === 'set' && active?.sets[panel.set] ? (
        <SetSheet
          exerciseName={activeName}
          setNumber={panel.set + 1}
          set={active.sets[panel.set] ?? { kind: 'work', done: false }}
          weightStep={prefs?.get(active.exerciseId)?.increment ?? defaultStep(activeExercise)}
          timed={activeExercise?.measure === 'time'}
          unilateral={activeExercise?.unilateral ?? false}
          onSave={(set, carryWeight) => {
            save(saveSet(log, panel.exercise, panel.set, set, carryWeight))
            close()
          }}
          onDelete={() => {
            save(removeSet(log, panel.exercise, panel.set))
            close()
          }}
          onClose={close}
        />
      ) : null}

      {panel?.kind === 'exercise' && active ? (
        <Sheet title={activeName} onClose={close}>
          <Button
            variant="secondary"
            onClick={() => setPanel({ kind: 'pick', replace: panel.exercise })}
          >
            Zamień ćwiczenie
          </Button>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              className="flex-1"
              disabled={panel.exercise === 0}
              onClick={() => {
                save(moveExercise(log, panel.exercise, -1))
                close()
              }}
            >
              Wyżej
            </Button>
            <Button
              variant="secondary"
              className="flex-1"
              disabled={panel.exercise === log.exercises.length - 1}
              onClick={() => {
                save(moveExercise(log, panel.exercise, 1))
                close()
              }}
            >
              Niżej
            </Button>
          </div>
          <Button
            variant="secondary"
            onClick={() => setPanel({ kind: 'prefs', exercise: panel.exercise })}
          >
            Notatka i ustawienia
          </Button>
          <Link
            to={`/postepy/cwiczenie/${encodeURIComponent(active.exerciseId)}`}
            className="flex min-h-12 items-center justify-center rounded-xl bg-surface-2 text-body font-semibold"
          >
            Historia ćwiczenia
          </Link>
          <Button
            variant="secondary"
            onClick={() => {
              save(removeExercise(log, panel.exercise))
              close()
            }}
          >
            Usuń z treningu
          </Button>
        </Sheet>
      ) : null}

      {panel?.kind === 'prefs' && active ? (
        <ExercisePrefsSheet
          exerciseId={active.exerciseId}
          exerciseName={activeName}
          timed={activeExercise?.measure === 'time'}
          prefs={prefs?.get(active.exerciseId)}
          defaultIncrement={defaultStep(activeExercise)}
          onClose={close}
        />
      ) : null}

      {panel?.kind === 'pick' ? (
        <ExercisePicker
          title={panel.replace === undefined ? 'Dodaj ćwiczenie' : 'Zamień ćwiczenie'}
          onPick={(exerciseId) => {
            const exercise = newExercise(exerciseId)
            save(
              panel.replace === undefined
                ? addExercise(log, exercise)
                : replaceExercise(log, panel.replace, exercise),
            )
            close()
          }}
          onClose={close}
        />
      ) : null}

      {panel?.kind === 'menu' ? (
        <Sheet title="Trening" onClose={close}>
          <label className="flex flex-col gap-1 text-caption text-muted">
            Data treningu
            <input
              type="date"
              value={log.date}
              max={today()}
              onChange={(event) => {
                if (event.target.value) {
                  save({ ...log, date: event.target.value })
                }
              }}
              className="min-h-12 rounded-xl border border-border bg-bg px-3 text-body text-text"
            />
          </label>
          {confirmDelete ? (
            <Button
              onClick={() => {
                void deleteWorkout(logId).then(() => navigate('/'))
              }}
            >
              Tak, usuń trening
            </Button>
          ) : (
            <Button variant="secondary" onClick={() => setConfirmDelete(true)}>
              Usuń trening
            </Button>
          )}
        </Sheet>
      ) : null}

      {panel?.kind === 'finish' ? (
        <FinishSheet
          initialRpe={log.sessionRpe}
          initialNote={log.note}
          onSave={(report) => {
            const { sessionRpe: _rpe, note: _note, ...rest } = log
            const next: WorkoutLog = { ...rest, status: 'done' }
            if (report.sessionRpe !== undefined) {
              next.sessionRpe = report.sessionRpe
            }
            if (report.note) {
              next.note = report.note
            }
            void saveWorkout(logId, next).then(() =>
              navigate(`/postepy/trening/${encodeURIComponent(logId)}`),
            )
          }}
          onClose={close}
        />
      ) : null}
    </Screen>
  )
}
