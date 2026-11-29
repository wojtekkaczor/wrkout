import type { LoggedExercise } from '@/domain'
import { formatKg, formatWeight } from '@/ui/format'

type Reason = NonNullable<LoggedExercise['prescription']>['reason']

const number = (value: unknown): number | undefined =>
  typeof value === 'number' ? value : undefined

/**
 * The engine's reason for a prescription as one sentence ("Dlaczego?").
 * Codes and their meaning: docs/03-silnik-treningowy.md §12.
 */
export function reasonText(reason: Reason, options: { timed?: boolean } = {}): string {
  const { params } = reason
  const lastWeight = number(params.lastWeightKg)
  const lastReps = typeof params.lastReps === 'string' ? params.lastReps : ''
  const delta = number(params.deltaKg)
  const pct = number(params.pct)
  const rir = number(params.rir)
  const weeks = number(params.weeks)
  const stalledFor = number(params.stalledFor)
  const unit = options.timed ? ' s' : ''
  const last =
    lastWeight === undefined
      ? `Ostatnio ${lastReps}${unit}`
      : `Ostatnio ${formatKg(lastWeight)} × ${lastReps}${unit}`

  let text: string
  switch (reason.code) {
    case 'CALIBRATE':
      text = options.timed
        ? `Pierwszy raz. Zacznij od około ${number(params.reps) ?? 0} s.`
        : `Pierwszy raz. Dobierz ciężar na około ${number(params.reps) ?? 0} powtórzeń z zapasem ${rir ?? 0}.`
      break
    case 'FIXED':
      text = 'Praca stała: jak ostatnio.'
      break
    case 'DELOAD':
      text = 'Tydzień lżejszy: mniej serii, mniejszy ciężar.'
      break
    case 'RETURN_FROM_BREAK':
      text =
        pct !== undefined && pct > 0
          ? `Wracasz po ${weeks ?? 0} tygodniach. Zaczynamy ${pct}% lżej.`
          : `Wracasz po ${weeks ?? 0} tygodniach. Zaczynamy spokojnie, od dołu zakresu.`
      break
    case 'BLOCK_START':
      text =
        delta !== undefined && delta < 0
          ? `Początek bloku: większy zapas, dlatego ${formatKg(-delta)} lżej.`
          : 'Początek bloku: ten sam ciężar, większy zapas.'
      break
    case 'RANGE_CHANGE':
      text = 'Nowy zakres powtórzeń: ciężar przeliczony z ostatniego wyniku.'
      break
    case 'HOLD_BELOW_RANGE':
      text =
        lastWeight === undefined
          ? 'Ostatnio poniżej zakresu. Jeszcze jedna próba.'
          : 'Ostatnio poniżej zakresu. Jeszcze jedna próba na tym ciężarze.'
      break
    case 'REDUCE':
      text = `Dwa razy poniżej zakresu. Zdejmujemy ${pct ?? 10}% i odbudowujemy.`
      break
    case 'HOLD_MIXED_WEIGHT':
      text =
        lastWeight === undefined
          ? 'Ostatnio serie na różnych ciężarach. Dziś wszystkie na jednym.'
          : `Ostatnio serie na różnych ciężarach. Dziś wszystkie na ${formatKg(lastWeight)}.`
      break
    case 'ADD_WEIGHT':
      text = `${last}: góra zakresu. Dokładamy ${formatKg(delta ?? 0)}.`
      break
    case 'ADD_WEIGHT_FAST':
      text = `${last} z dużym zapasem. Dokładamy ${formatKg(delta ?? 0)}.`
      break
    case 'EXTEND_REPS':
      if (options.timed) {
        text = 'Góra zakresu. Wydłużamy czas.'
      } else if (lastWeight === undefined) {
        text = 'Góra zakresu. Dokładamy powtórzenia.'
      } else {
        text = `Kolejny ciężar to za duży skok. Zostajemy na ${formatWeight(lastWeight)} kg i dokładamy powtórzenia.`
      }
      break
    case 'HOLD_HARD':
      text = 'Ostatnio było ciężej niż planowano. Powtarzamy.'
      break
    case 'ADD_REPS':
      text = options.timed
        ? `${last}. Dziś po 5 s dłużej.`
        : `${last}. Dziś po jednym powtórzeniu więcej.`
      break
    case 'ADD_REPS_FAST':
      text = options.timed
        ? `${last} z dużym zapasem. Dziś po 10 s dłużej.`
        : `${last} z dużym zapasem. Dziś po dwa powtórzenia więcej.`
      break
    case 'READINESS_3':
      text = 'Średnie samopoczucie: bez dokładania, większy zapas. Tylko dziś.'
      break
    case 'READINESS_2':
      text = 'Słabsze samopoczucie: o serię mniej i 5% lżej. Tylko dziś.'
      break
    case 'USER_OVERRIDE':
      text = 'Ustawione ręcznie.'
      break
    default:
      text = ''
  }
  if (stalledFor !== undefined && stalledFor >= 4) {
    return `${text} Od ${stalledFor} treningów bez postępu: rozważ lżejszy start (−10%) albo zamianę ćwiczenia.`
  }
  if (stalledFor !== undefined && stalledFor >= 3) {
    return `${text} Od ${stalledFor} treningów bez postępu.`
  }
  return text
}
