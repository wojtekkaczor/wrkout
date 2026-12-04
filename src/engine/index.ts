export { ENGINE } from './config'
export { addDays, dayToUtcMs, startOfWeek, utcMsToDay, weekdayOf } from './dates'
export { draftExercises, draftSets } from './journal/draft'
export {
  weekReport,
  weeksWithEntries,
  type WeekRecord,
  type WeekReport,
} from './reports/week'
export {
  blockEndDay,
  blockLengthWeeks,
  blockWeek,
  blockWeekByIndex,
  dateInWeek,
  defaultSessionDays,
  nextBlock,
  weekSessions,
  type BlockWeek,
  type SessionStatus,
  type WeekSession,
} from './plan/block'
export {
  generatePlan,
  isAvailable,
  type GeneratedPlan,
  type GeneratedSession,
  type GeneratedSlot,
  type PlanAnswers,
  type SplitKey,
} from './plan/generate'
export {
  estimateSessionMinutes,
  incrementFor,
  isFixedWork,
  prescribeSession,
  type PrescribedExercise,
  type SessionInput,
} from './plan/session'
export { paceSecPerKm, weeklyRunTotals, type WeekRunTotals } from './running/summary'
export { estimateOneRepMax } from './strength/e1rm'
export {
  exerciseHistory,
  exerciseRecords,
  metricSeries,
  progressMetric,
  sortLogs,
  summarizeExercises,
  workoutRecords,
  type ExerciseSummary,
  type Performance,
  type ProgressMetric,
  type Records,
  type WorkoutRecord,
} from './strength/history'
export {
  applyReadiness,
  calibrationWeight,
  exerciseEntries,
  prescribe,
  qualifies,
  stalledStreak,
  toGrid,
  workingWeight,
  type ExerciseEntry,
  type PrescribeInput,
  type Prescription,
  type Reason,
  type ReasonCode,
} from './strength/prescribe'
export { targetRir, type BlockWeekRef } from './strength/rir'
