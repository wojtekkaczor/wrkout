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
  /** Only for estimating how long a session takes; the app does not time rests. */
  sessionTime: {
    warmupSec: 300,
    setWorkSec: 40,
    restSec: { main: 180, supplementary: 150, accessory: 90 },
    changeoverSec: 60,
  },
} as const
