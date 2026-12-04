import type { Goal, Level } from '@/domain'
import { ENGINE, type GeneratedPlan, type PlanAnswers, type SplitKey } from '@/engine'
import { MUSCLE_LABELS } from '@/features/exercises/labels'
import { plural } from '@/ui/format'

export const SPLIT_NAMES: Record<SplitKey, string> = {
  full_body: 'Całe ciało A / B',
  upper_lower_full: 'Góra / Dół / Całe ciało',
  upper_lower: 'Góra / Dół',
  upper_lower_ppl: 'Góra / Dół + Push / Pull / Nogi',
  ppl: 'Push / Pull / Nogi',
}

const SPLIT_WHY: Record<SplitKey, string> = {
  full_body: 'Każdy trening obejmuje całe ciało, więc każda partia pracuje dwa razy w tygodniu.',
  upper_lower_full: 'Góra, dół i całe ciało: każda partia pracuje dwa razy w tygodniu.',
  upper_lower:
    'Dwa razy góra i dwa razy dół, za każdym razem z innymi ćwiczeniami. Każda partia pracuje dwa razy w tygodniu.',
  upper_lower_ppl: 'Góra i dół, a potem push, pull i nogi: każda partia pracuje dwa razy w tygodniu.',
  ppl: 'Push, pull i nogi dwa razy w tygodniu, za drugim razem z innymi ćwiczeniami.',
}

export const GOAL_LABELS: Record<Goal, string> = {
  physique: 'sylwetka',
  strength: 'siła',
  fitness: 'ogólna forma',
}

export const LEVEL_LABELS: Record<Level, string> = {
  beginner: 'początkujący',
  intermediate: 'średni',
  advanced: 'zaawansowany',
}

const SESSIONS_FORMS = ['trening', 'treningi', 'treningów'] as const

/** "4 treningi w tygodniu". */
export function sessionsPerWeek(count: number): string {
  return `${plural(count, SESSIONS_FORMS)} w tygodniu`
}

/**
 * Two or three sentences on why the plan looks the way it does, each one
 * following from an answer of the interview.
 */
export function planReasons(answers: PlanAnswers, plan: GeneratedPlan): string[] {
  const [low, high] = ENGINE.generator.ranges[answers.goal].main
  const volume = ENGINE.generator.volume[answers.level]
  const usual =
    answers.goal === 'fitness' ? Math.round((volume.min + volume.start) / 2) : volume.start
  const reasons = [
    SPLIT_WHY[plan.split],
    `Cel „${GOAL_LABELS[answers.goal]}”, staż ${LEVEL_LABELS[answers.level]}: ćwiczenia główne po ${low}–${high} powtórzeń, około ${usual} serii na partię w tygodniu.`,
  ]
  if (answers.priority.length > 0) {
    const names = answers.priority.map((muscle) => MUSCLE_LABELS[muscle].toLowerCase())
    reasons.push(`Więcej pracy dostają: ${names.join(', ')}.`)
  }
  if (plan.legFactor < 1) {
    const less = Math.round((1 - plan.legFactor) * 100)
    reasons.push(`Biegasz, więc nogi dostają około ${less}% mniej serii, żeby nie kumulować zmęczenia.`)
  }
  if (plan.sessions.some((session) => session.trimmed)) {
    reasons.push(
      `Treningi mieszczą się w ${answers.sessionMinutes} min: odpadła część ćwiczeń dodatkowych.`,
    )
  }
  if (!answers.equipment.includes('gym')) {
    reasons.push(
      answers.equipment.includes('pullup_bar')
        ? 'Ćwiczenia są dobrane pod trening w domu.'
        : 'Ćwiczenia są dobrane pod trening w domu. Bez drążka praca na plecy jest ograniczona.',
    )
  }
  return reasons
}
