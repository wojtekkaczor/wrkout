/**
 * Every tunable number of the engine lives here (docs/03-silnik-treningowy.md §13).
 * They are starting values, to be adjusted after the first weeks of real use.
 */
export const ENGINE = {
  block: {
    /** Target reps in reserve over the working weeks of a block. */
    rir: {
      compound: { start: 3, end: 1, beginnerEnd: 2 },
      isolation: { start: 2, end: 0, beginnerEnd: 1 },
      /** A slot with its own target starts the block this much higher. */
      slotSpan: 2,
      max: 4,
      deload: 4,
    },
    deload: { weightFactor: 0.9, setsFactor: 0.5 },
  },
  progression: {
    e1rmDivisor: 30,
    /** A performance older than this no longer counts as current. */
    referenceWindowDays: 28,
    reducePct: 10,
    returnPctPerWeek: 5,
    returnFreeWeeks: 2,
    returnMaxPct: 20,
    /** Reported RIR this far above the target speeds progression up. */
    fastRirMargin: 2,
    /** Reported RIR this far below the target holds progression. */
    hardRirMargin: 2,
    /** How far above the range reps may go when the next weight is too big a jump. */
    extendSteps: 5,
    timeStepSec: 5,
    stagnationAfter: 3,
    suggestResetAfter: 4,
    /** Keeps 9.9999 from being cut down to 9. */
    epsilon: 1e-6,
  },
  /** Load step for an exercise without a known kind of equipment. */
  fallbackIncrementKg: 2.5,
  readiness: {
    /** Score 2: lighter and shorter, for this session only. */
    lowWeightFactor: 0.95,
    lowMinSetsToCut: 3,
    rirBonus: 1,
  },
  /** Building a week of sessions from the starting interview (docs/03 §4). */
  generator: {
    minDays: 2,
    maxDays: 6,
    /** Sets per exercise before balancing, by experience. */
    baseSets: {
      beginner: { main: 3, supplementary: 2, accessory: 2 },
      intermediate: { main: 3, supplementary: 3, accessory: 2 },
      advanced: { main: 4, supplementary: 3, accessory: 3 },
    },
    maxSets: { main: 5, supplementary: 4, accessory: 4 },
    minSets: 2,
    /** How many sets balancing may add to one exercise; more for a priority muscle. */
    addSets: 1,
    addPrioritySets: 2,
    ranges: {
      physique: { main: [6, 10], supplementary: [8, 12], accessory: [10, 15] },
      strength: { main: [4, 6], supplementary: [6, 10], accessory: [10, 15] },
      fitness: { main: [8, 12], supplementary: [10, 15], accessory: [12, 15] },
    },
    /** Light isolation work that responds better to more reps. */
    highRepRoles: ['iso_delts_side', 'iso_delts_rear', 'iso_calves'],
    highRepRange: [12, 20],
    timedRange: [30, 60],
    /** Weekly work sets per muscle group; a secondary muscle counts for half a set. */
    volume: {
      beginner: { min: 4, start: 8, priority: 10, max: 14 },
      intermediate: { min: 6, start: 10, priority: 14, max: 20 },
      advanced: { min: 6, start: 12, priority: 16, max: 24 },
    },
    secondaryShare: 0.5,
    legMuscles: ['quads', 'hamstrings', 'glutes', 'calves'],
    /** Less leg volume the more the user runs. */
    legFactorByRuns: [
      { upToRuns: 2, factor: 1 },
      { upToRuns: 3, factor: 0.85 },
      { upToRuns: 99, factor: 0.7 },
    ],
  },
  /** Only for estimating how long a session takes; the app does not time rests. */
  sessionTime: {
    warmupSec: 300,
    setWorkSec: 40,
    restSec: { main: 180, supplementary: 150, accessory: 90 },
    changeoverSec: 60,
  },
} as const
