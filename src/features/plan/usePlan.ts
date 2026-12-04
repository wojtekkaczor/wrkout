import { useMemo } from 'react'
import {
  today,
  useActiveBlock,
  useBodyMetrics,
  useExercisePrefs,
  useExercises,
  usePlannedSessions,
  useProfile,
  useSettings,
  useWorkoutLogs,
  useWorkoutTemplates,
} from '@/data'
import type { Block, Day, Doc, Exercise, Profile, Settings, WorkoutTemplate } from '@/domain'
import {
  blockWeek,
  estimateSessionMinutes,
  prescribeSession,
  weekSessions,
  type BlockWeek,
  type PrescribedExercise,
  type WeekSession,
} from '@/engine'

export type Plan = {
  /** The running block; absent in journal mode. */
  block?: Doc<Block>
  day: Day
  /** The week of the block that contains today. */
  week?: BlockWeek
  settings: Settings
  /** "Moje treningi" that are not archived, in their order. */
  templateList: Doc<WorkoutTemplate>[]
  templates: Map<string, Doc<WorkoutTemplate>>
  exercises: Map<string, Exercise>
  profile: Profile
  level: Profile['strengthLevel']
  /** Nothing has been logged or set up yet: a new user. */
  empty: boolean
  /** Sessions of a week of the running block, with their status. */
  sessions: (week: BlockWeek) => WeekSession[]
  /** What the engine would prescribe for a workout today, in the given week. */
  preview: (template: WorkoutTemplate, week: BlockWeek) => PrescribedExercise[]
  minutes: (template: WorkoutTemplate) => number
}

/**
 * Everything the plan screens need, read live from the local database.
 * `undefined` until the first read completes.
 */
export function usePlan(): Plan | undefined {
  const blockState = useActiveBlock()
  const templateDocs = useWorkoutTemplates()
  const exerciseDocs = useExercises()
  const logs = useWorkoutLogs()
  const decisions = usePlannedSessions()
  const prefs = useExercisePrefs()
  const settings = useSettings()
  const profile = useProfile()
  const bodyMetrics = useBodyMetrics()
  const day = today()

  return useMemo(() => {
    if (
      !blockState ||
      !templateDocs ||
      !exerciseDocs ||
      !logs ||
      !decisions ||
      !prefs ||
      !settings ||
      !profile ||
      !bodyMetrics
    ) {
      return undefined
    }
    const block = blockState.doc
    const templateList = templateDocs
      .filter((template) => !template.data.archived)
      .sort((a, b) => a.data.order - b.data.order || a.data.name.localeCompare(b.data.name, 'pl'))
    const exercises = new Map<string, Exercise>(exerciseDocs.map((doc) => [doc.id, doc.data]))
    const finished = logs.filter((log) => log.data.status === 'done')
    const bodyWeightKg = bodyMetrics.filter((metric) => metric.date <= day).at(-1)?.weightKg
    const plan: Plan = {
      day,
      settings,
      templateList,
      templates: new Map(templateList.map((template) => [template.id, template])),
      exercises,
      profile,
      level: profile.strengthLevel,
      empty: templateList.length === 0 && logs.length === 0 && !block,
      sessions: (week) =>
        block ? weekSessions({ block: block.data, week, logs, decisions, today: day }) : [],
      preview: (template, week) =>
        prescribeSession({
          template,
          logs: finished,
          exercises,
          prefs,
          increments: settings.increments,
          level: profile.strengthLevel,
          week,
          date: day,
          bodyWeightKg,
        }),
      minutes: (template) => estimateSessionMinutes(template, exercises),
    }
    if (block) {
      plan.block = block
      const week = blockWeek(block.data, day)
      if (week) {
        plan.week = week
      }
    }
    return plan
  }, [blockState, templateDocs, exerciseDocs, logs, decisions, prefs, settings, profile, bodyMetrics, day])
}
