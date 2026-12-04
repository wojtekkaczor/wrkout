import type { Equipment, Exercise, SlotRole } from '@/domain'

export type CatalogExercise = Exercise & {
  id: string
  /** The slot of a session this exercise can fill. */
  role: SlotRole
  /** What it takes beyond the floor; absent for pure bodyweight work. */
  needs?: Equipment
}

type Options = Partial<Exercise> & { needs?: Equipment }

const KIND_NEEDS: Record<NonNullable<Exercise['incrementKind']>, Equipment | undefined> = {
  barbell: 'gym',
  machine: 'gym',
  dumbbell: 'dumbbells',
  bodyweight: undefined,
}

function entry(
  id: string,
  name: string,
  role: SlotRole,
  tier: Exercise['tier'],
  primary: NonNullable<Exercise['primary']>,
  secondary: Exercise['secondary'],
  incrementKind: NonNullable<Exercise['incrementKind']>,
  options: Options = {},
): CatalogExercise {
  const { needs = KIND_NEEDS[incrementKind], ...extra } = options
  const exercise: CatalogExercise = {
    id: `cat:${id}`,
    role,
    name,
    tier,
    measure: 'reps',
    load: incrementKind === 'bodyweight' ? 'bodyweight' : 'external',
    unilateral: false,
    primary,
    secondary,
    incrementKind,
    ...extra,
  }
  if (needs) {
    exercise.needs = needs
  }
  return exercise
}

/**
 * Built-in exercises, used by the plan generator and the starter sets. Ids
 * never change: workouts logged against them must stay readable.
 *
 * Within a role the order is the order of preference: the generator takes the
 * first exercise the user's equipment allows, then the next one when the role
 * comes up again in the week. Barbell and machine work therefore comes first,
 * then dumbbells, then bodyweight.
 */
export const CATALOG_EXERCISES: CatalogExercise[] = [
  // Horizontal push
  entry('bench-press', 'Wyciskanie sztangi na ławce poziomej', 'push_horizontal', 'main', 'chest', ['triceps', 'shoulders'], 'barbell'),
  entry('incline-bench-press', 'Wyciskanie sztangi na ławce skośnej', 'push_horizontal', 'supplementary', 'chest', ['shoulders', 'triceps'], 'barbell'),
  entry('db-bench-press', 'Wyciskanie hantli na ławce poziomej', 'push_horizontal', 'supplementary', 'chest', ['triceps', 'shoulders'], 'dumbbell'),
  entry('incline-db-press', 'Wyciskanie hantli na ławce skośnej', 'push_horizontal', 'supplementary', 'chest', ['shoulders', 'triceps'], 'dumbbell'),
  entry('machine-chest-press', 'Wyciskanie na maszynie siedząc', 'push_horizontal', 'supplementary', 'chest', ['triceps', 'shoulders'], 'machine'),
  entry('push-up', 'Pompki', 'push_horizontal', 'supplementary', 'chest', ['triceps', 'shoulders'], 'bodyweight'),
  entry('decline-push-up', 'Pompki z nogami na podwyższeniu', 'push_horizontal', 'supplementary', 'chest', ['shoulders', 'triceps'], 'bodyweight'),

  // Vertical push
  entry('overhead-press', 'Wyciskanie sztangi nad głowę', 'push_vertical', 'main', 'shoulders', ['triceps'], 'barbell'),
  entry('db-shoulder-press', 'Wyciskanie hantli nad głowę siedząc', 'push_vertical', 'supplementary', 'shoulders', ['triceps'], 'dumbbell'),
  entry('arnold-press', 'Wyciskanie hantli z rotacją (Arnoldki)', 'push_vertical', 'supplementary', 'shoulders', ['triceps'], 'dumbbell'),
  entry('machine-shoulder-press', 'Wyciskanie nad głowę na maszynie', 'push_vertical', 'supplementary', 'shoulders', ['triceps'], 'machine'),
  entry('pike-push-up', 'Pompki w podporze z biodrami w górze', 'push_vertical', 'supplementary', 'shoulders', ['triceps'], 'bodyweight'),

  // Horizontal pull
  entry('barbell-row', 'Wiosłowanie sztangą w opadzie', 'pull_horizontal', 'supplementary', 'back', ['biceps'], 'barbell'),
  entry('seated-row', 'Wiosłowanie na wyciągu siedząc', 'pull_horizontal', 'supplementary', 'back', ['biceps'], 'machine'),
  entry('db-row', 'Wiosłowanie hantlą w oparciu o ławkę', 'pull_horizontal', 'supplementary', 'back', ['biceps'], 'dumbbell', { unilateral: true }),
  entry('chest-supported-row', 'Wiosłowanie hantlami z klatką na ławce', 'pull_horizontal', 'supplementary', 'back', ['biceps'], 'dumbbell'),
  entry('inverted-row', 'Podciąganie australijskie', 'pull_horizontal', 'supplementary', 'back', ['biceps'], 'bodyweight', { needs: 'pullup_bar' }),
  entry('towel-row', 'Wiosłowanie z ręcznikiem w drzwiach', 'pull_horizontal', 'supplementary', 'back', ['biceps'], 'bodyweight', { load: 'none' }),

  // Vertical pull
  entry('lat-pulldown', 'Ściąganie drążka wyciągu do klatki', 'pull_vertical', 'supplementary', 'back', ['biceps'], 'machine'),
  entry('pull-up', 'Podciąganie na drążku', 'pull_vertical', 'supplementary', 'back', ['biceps'], 'bodyweight', { needs: 'pullup_bar' }),
  entry('neutral-pulldown', 'Ściąganie uchwytu neutralnego do klatki', 'pull_vertical', 'supplementary', 'back', ['biceps'], 'machine'),
  entry('chin-up', 'Podciąganie podchwytem', 'pull_vertical', 'supplementary', 'back', ['biceps'], 'bodyweight', { needs: 'pullup_bar' }),

  // Squat
  entry('squat', 'Przysiad ze sztangą', 'squat', 'main', 'quads', ['glutes'], 'barbell'),
  entry('leg-press', 'Wypychanie na suwnicy', 'squat', 'supplementary', 'quads', ['glutes'], 'machine'),
  entry('hack-squat', 'Przysiad na maszynie hack', 'squat', 'supplementary', 'quads', ['glutes'], 'machine'),
  entry('goblet-squat', 'Przysiad z hantlą przy klatce', 'squat', 'supplementary', 'quads', ['glutes'], 'dumbbell'),
  entry('bw-squat', 'Przysiad z masą ciała', 'squat', 'supplementary', 'quads', ['glutes'], 'bodyweight'),

  // Hinge
  entry('romanian-deadlift', 'Martwy ciąg rumuński', 'hinge', 'supplementary', 'hamstrings', ['glutes', 'back'], 'barbell'),
  entry('deadlift', 'Martwy ciąg', 'hinge', 'main', 'hamstrings', ['glutes', 'back'], 'barbell'),
  entry('db-romanian-deadlift', 'Martwy ciąg rumuński z hantlami', 'hinge', 'supplementary', 'hamstrings', ['glutes', 'back'], 'dumbbell'),
  entry('single-leg-rdl', 'Martwy ciąg na jednej nodze z hantlą', 'hinge', 'supplementary', 'hamstrings', ['glutes'], 'dumbbell', { unilateral: true }),
  entry('single-leg-glute-bridge', 'Mostek biodrowy na jednej nodze', 'hinge', 'supplementary', 'glutes', ['hamstrings'], 'bodyweight', { unilateral: true }),

  // Single leg
  entry('split-squat', 'Przysiad bułgarski z hantlami', 'single_leg', 'supplementary', 'quads', ['glutes'], 'dumbbell', { unilateral: true }),
  entry('lunge', 'Wykroki chodzone z hantlami', 'single_leg', 'supplementary', 'quads', ['glutes'], 'dumbbell', { unilateral: true }),
  entry('bw-split-squat', 'Przysiad bułgarski bez obciążenia', 'single_leg', 'supplementary', 'quads', ['glutes'], 'bodyweight', { unilateral: true }),
  entry('step-up', 'Wejścia na podwyższenie', 'single_leg', 'supplementary', 'quads', ['glutes'], 'bodyweight', { unilateral: true }),

  // Isolation: shoulders
  entry('lateral-raise', 'Wznosy hantli bokiem', 'iso_delts_side', 'accessory', 'shoulders', [], 'dumbbell'),
  entry('cable-lateral-raise', 'Wznosy bokiem na wyciągu', 'iso_delts_side', 'accessory', 'shoulders', [], 'machine', { unilateral: true }),
  entry('face-pull', 'Face pull na wyciągu', 'iso_delts_rear', 'accessory', 'shoulders', ['back'], 'machine'),
  entry('rear-delt-fly', 'Odwrotne rozpiętki z hantlami', 'iso_delts_rear', 'accessory', 'shoulders', ['back'], 'dumbbell'),
  entry('reverse-pec-deck', 'Odwrotne rozpiętki na maszynie', 'iso_delts_rear', 'accessory', 'shoulders', ['back'], 'machine'),
  entry('prone-y-raise', 'Unoszenie ramion w leżeniu na brzuchu', 'iso_delts_rear', 'accessory', 'shoulders', ['back'], 'bodyweight', { load: 'none' }),

  // Isolation: arms
  entry('biceps-curl', 'Uginanie ramion z hantlami', 'iso_biceps', 'accessory', 'biceps', [], 'dumbbell'),
  entry('barbell-curl', 'Uginanie ramion ze sztangą', 'iso_biceps', 'accessory', 'biceps', [], 'barbell'),
  entry('hammer-curl', 'Uginanie ramion z hantlami chwytem młotkowym', 'iso_biceps', 'accessory', 'biceps', [], 'dumbbell'),
  entry('cable-curl', 'Uginanie ramion na wyciągu', 'iso_biceps', 'accessory', 'biceps', [], 'machine'),
  entry('triceps-pushdown', 'Prostowanie ramion na wyciągu', 'iso_triceps', 'accessory', 'triceps', [], 'machine'),
  entry('skull-crusher', 'Prostowanie ramion ze sztangą leżąc', 'iso_triceps', 'accessory', 'triceps', [], 'barbell'),
  entry('cable-overhead-extension', 'Prostowanie ramion nad głową na wyciągu', 'iso_triceps', 'accessory', 'triceps', [], 'machine'),
  entry('overhead-triceps-extension', 'Prostowanie ramion z hantlą nad głową', 'iso_triceps', 'accessory', 'triceps', [], 'dumbbell'),
  entry('diamond-push-up', 'Pompki wąskie', 'iso_triceps', 'accessory', 'triceps', ['chest'], 'bodyweight'),
  entry('bench-dip', 'Pompki tyłem w oparciu o ławkę', 'iso_triceps', 'accessory', 'triceps', ['shoulders'], 'bodyweight'),

  // Isolation: legs
  entry('leg-extension', 'Prostowanie nóg siedząc', 'iso_quads', 'accessory', 'quads', [], 'machine'),
  entry('leg-curl', 'Uginanie nóg leżąc', 'iso_hamstrings', 'accessory', 'hamstrings', [], 'machine'),
  entry('seated-leg-curl', 'Uginanie nóg siedząc', 'iso_hamstrings', 'accessory', 'hamstrings', [], 'machine'),
  entry('hip-thrust', 'Hip thrust ze sztangą', 'iso_glutes', 'supplementary', 'glutes', ['hamstrings'], 'barbell'),
  entry('db-hip-thrust', 'Hip thrust z hantlą', 'iso_glutes', 'supplementary', 'glutes', ['hamstrings'], 'dumbbell'),
  entry('glute-bridge', 'Mostek biodrowy', 'iso_glutes', 'accessory', 'glutes', ['hamstrings'], 'bodyweight'),
  entry('calf-raise', 'Wspięcia na palce stojąc', 'iso_calves', 'accessory', 'calves', [], 'machine'),
  entry('seated-calf-raise', 'Wspięcia na palce siedząc', 'iso_calves', 'accessory', 'calves', [], 'machine'),
  entry('db-calf-raise', 'Wspięcia na palce z hantlami', 'iso_calves', 'accessory', 'calves', [], 'dumbbell'),
  entry('single-leg-calf-raise', 'Wspięcia na palce na jednej nodze', 'iso_calves', 'accessory', 'calves', [], 'bodyweight', { unilateral: true }),

  // Isolation: trunk, chest, back
  entry('cable-crunch', 'Spięcia brzucha na wyciągu', 'iso_abs', 'accessory', 'abs', [], 'machine'),
  entry('hanging-leg-raise', 'Unoszenie nóg w zwisie', 'iso_abs', 'accessory', 'abs', [], 'bodyweight', { needs: 'pullup_bar' }),
  entry('plank', 'Deska', 'iso_abs', 'accessory', 'abs', [], 'bodyweight', { measure: 'time', load: 'none' }),
  entry('crunch', 'Spięcia brzucha leżąc', 'iso_abs', 'accessory', 'abs', [], 'bodyweight', { load: 'none' }),
  entry('cable-fly', 'Rozpiętki na wyciągu', 'iso_chest', 'accessory', 'chest', [], 'machine'),
  entry('pec-deck', 'Rozpiętki na maszynie', 'iso_chest', 'accessory', 'chest', [], 'machine'),
  entry('db-fly', 'Rozpiętki z hantlami', 'iso_chest', 'accessory', 'chest', [], 'dumbbell'),
  entry('straight-arm-pulldown', 'Ściąganie drążka prostymi rękami', 'iso_back', 'accessory', 'back', [], 'machine'),
  entry('db-pullover', 'Przenoszenie hantli za głowę leżąc', 'iso_back', 'accessory', 'back', ['chest'], 'dumbbell'),
]
