import {
  BLOCK_SCHEMA_VERSION,
  BODY_METRIC_SCHEMA_VERSION,
  EXERCISE_PREFS_SCHEMA_VERSION,
  EXERCISE_SCHEMA_VERSION,
  PLANNED_SESSION_SCHEMA_VERSION,
  PROFILE_SCHEMA_VERSION,
  RUN_LOG_SCHEMA_VERSION,
  WORKOUT_LOG_SCHEMA_VERSION,
  WORKOUT_TEMPLATE_SCHEMA_VERSION,
  blockSchema,
  bodyMetricSchema,
  exercisePrefsSchema,
  exerciseSchema,
  plannedSessionSchema,
  profileSchema,
  runLogSchema,
  workoutLogSchema,
  workoutTemplateSchema,
  type Block,
  type BodyMetric,
  type Exercise,
  type ExercisePrefs,
  type PlannedSession,
  type Profile,
  type RunLog,
  type WorkoutLog,
  type WorkoutTemplate,
} from '@/domain'
import { db, type WrkoutDb } from './db'
import { DocRepo } from './docRepo'

export function createRepos(database: WrkoutDb, now?: () => number) {
  return {
    exercises: new DocRepo<Exercise>({
      table: database.exercises,
      type: 'exercise',
      schema: exerciseSchema,
      schemaVersion: EXERCISE_SCHEMA_VERSION,
      now,
    }),
    workoutTemplates: new DocRepo<WorkoutTemplate>({
      table: database.workoutTemplates,
      type: 'workoutTemplate',
      schema: workoutTemplateSchema,
      schemaVersion: WORKOUT_TEMPLATE_SCHEMA_VERSION,
      now,
    }),
    workoutLogs: new DocRepo<WorkoutLog>({
      table: database.workoutLogs,
      type: 'workoutLog',
      schema: workoutLogSchema,
      schemaVersion: WORKOUT_LOG_SCHEMA_VERSION,
      now,
    }),
    runLogs: new DocRepo<RunLog>({
      table: database.runLogs,
      type: 'runLog',
      schema: runLogSchema,
      schemaVersion: RUN_LOG_SCHEMA_VERSION,
      now,
    }),
    exercisePrefs: new DocRepo<ExercisePrefs>({
      table: database.exercisePrefs,
      type: 'exercisePrefs',
      schema: exercisePrefsSchema,
      schemaVersion: EXERCISE_PREFS_SCHEMA_VERSION,
      now,
    }),
    bodyMetrics: new DocRepo<BodyMetric>({
      table: database.bodyMetrics,
      type: 'bodyMetric',
      schema: bodyMetricSchema,
      schemaVersion: BODY_METRIC_SCHEMA_VERSION,
      now,
    }),
    blocks: new DocRepo<Block>({
      table: database.blocks,
      type: 'block',
      schema: blockSchema,
      schemaVersion: BLOCK_SCHEMA_VERSION,
      now,
    }),
    plannedSessions: new DocRepo<PlannedSession>({
      table: database.plannedSessions,
      type: 'plannedSession',
      schema: plannedSessionSchema,
      schemaVersion: PLANNED_SESSION_SCHEMA_VERSION,
      now,
    }),
    profile: new DocRepo<Profile>({
      table: database.singletons,
      type: 'profile',
      schema: profileSchema,
      schemaVersion: PROFILE_SCHEMA_VERSION,
      now,
    }),
  }
}

export type Repos = ReturnType<typeof createRepos>

export const repos = createRepos(db)
