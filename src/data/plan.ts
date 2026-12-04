import {
  PROFILE_ID,
  blockId,
  defaultProfile,
  plannedSessionId,
  uuidv7,
  type Block,
  type Day,
  type Doc,
  type Exercise,
  type ExercisePrefs,
  type Level,
  type PlannedSession,
  type Profile,
  type Slot,
  type WorkoutLog,
  type WorkoutTemplate,
} from '@/domain'
import {
  addDays,
  blockEndDay,
  blockWeek,
  nextBlock,
  prescribeSession,
  startOfWeek,
  type GeneratedPlan,
  type PlanAnswers,
} from '@/engine'
import { ensureCatalogExercises } from './catalog'
import { repos } from './repos'
import { loadSettings, updateSettings } from './settings'

/** Stored profile, or the defaults when nothing has been saved yet. */
export async function loadProfile(): Promise<Profile> {
  return (await repos.profile.get(PROFILE_ID))?.data ?? defaultProfile
}

/** The block being trained now. Without one the app works as a journal. */
export async function activeBlock(): Promise<Doc<Block> | undefined> {
  const blocks = await repos.blocks.list()
  return blocks
    .filter((block) => block.data.status === 'active')
    .sort((a, b) => b.data.startDate.localeCompare(a.data.startDate))[0]
}

export type PlanOptions = {
  level: Level
  /** The sessions of the week: which of "Moje treningi", on which day. */
  sessions: Block['sessions']
  workWeeks: number
  /** A new block starts next week instead of in the week of `day`. */
  startNextWeek?: boolean
}

/**
 * Switches programming on, starting a block in the week of `day` or the one
 * after it. When a block is already running, its sessions and length are
 * updated instead.
 */
export async function savePlan(options: PlanOptions, day: Day): Promise<void> {
  if (options.sessions.length === 0) {
    throw new Error('A plan needs at least one session')
  }
  await repos.profile.put(PROFILE_ID, { ...(await loadProfile()), strengthLevel: options.level })
  const settings = await updateSettings({ blockWorkWeeks: options.workWeeks })
  const current = await activeBlock()
  if (current) {
    await repos.blocks.put(current.id, {
      ...current.data,
      sessions: options.sessions,
      workWeeks: options.workWeeks,
    })
    return
  }
  const blocks = await repos.blocks.list()
  const thisWeek = startOfWeek(day, settings.weekStart)
  const startDate = options.startNextWeek ? addDays(thisWeek, 7) : thisWeek
  const id = blockId(startDate)
  const index =
    blocks.find((block) => block.id === id)?.data.index ??
    blocks.reduce((highest, block) => Math.max(highest, block.data.index), 0) + 1
  await repos.blocks.put(id, {
    index,
    startDate,
    workWeeks: options.workWeeks,
    status: 'active',
    sessions: options.sessions,
    source: 'user',
  })
}

/**
 * Puts a plan built from the starting interview to work: its sessions join
 * "Moje treningi", the answers become the profile and a new block starts.
 * Sessions an earlier generated plan left behind are archived; the user's own
 * workouts and the whole history stay as they are.
 */
export async function adoptGeneratedPlan(
  input: { answers: PlanAnswers; plan: GeneratedPlan; startNextWeek?: boolean },
  day: Day,
  now: number = Date.now(),
): Promise<void> {
  const { answers, plan } = input
  if (plan.sessions.length === 0) {
    throw new Error('A plan needs at least one session')
  }
  await ensureCatalogExercises(
    plan.sessions.flatMap((session) => session.slots.map((slot) => slot.exerciseId)),
  )

  const existing = await repos.workoutTemplates.list()
  for (const template of existing) {
    if (template.data.source === 'engine' && !template.data.archived) {
      await repos.workoutTemplates.put(template.id, { ...template.data, archived: true })
    }
  }
  let order = existing.reduce((highest, doc) => Math.max(highest, doc.data.order + 1), 0)
  const sessions: Block['sessions'] = []
  for (const [sessionIndex, session] of plan.sessions.entries()) {
    const id = uuidv7(now + sessionIndex)
    const slots: Slot[] = session.slots.map((slot, slotIndex) => ({
      ...slot,
      id: uuidv7(now + sessionIndex * 100 + slotIndex),
    }))
    await repos.workoutTemplates.put(id, {
      name: session.name,
      order,
      focus: session.focus,
      slots,
      source: 'engine',
    })
    sessions.push({ templateId: id, day: session.day })
    order += 1
  }

  await repos.profile.put(PROFILE_ID, {
    ...(await loadProfile()),
    strengthLevel: answers.level,
    goal: answers.goal,
    priorityMuscles: answers.priority,
    equipment: answers.equipment,
    maxSessionMin: answers.sessionMinutes,
    runsPerWeek: answers.runsPerWeek,
  })

  const settings = await loadSettings()
  const thisWeek = startOfWeek(day, settings.weekStart)
  const startDate = input.startNextWeek ? addDays(thisWeek, 7) : thisWeek
  const id = blockId(startDate)
  const blocks = await repos.blocks.list()
  for (const block of blocks) {
    if (block.data.status === 'active' && block.id !== id) {
      await repos.blocks.put(block.id, { ...block.data, status: 'done' })
    }
  }
  const index =
    blocks.find((block) => block.id === id)?.data.index ??
    blocks.reduce((highest, block) => Math.max(highest, block.data.index), 0) + 1
  await repos.blocks.put(id, {
    index,
    startDate,
    workWeeks: settings.blockWorkWeeks,
    status: 'active',
    sessions,
    source: 'engine',
  })
}

/** Back to the journal: workouts and history stay, prescriptions stop. */
export async function disableProgramming(): Promise<void> {
  const current = await activeBlock()
  if (current) {
    await repos.blocks.put(current.id, { ...current.data, status: 'done' })
  }
}

/**
 * Opens the next block once the current one is over; it keeps the sessions
 * that still exist. Weeks need no step of their own: they are derived from the
 * block. Safe to call on every start of the app, also offline.
 */
export async function rollBlock(day: Day): Promise<void> {
  const current = await activeBlock()
  if (!current || day <= blockEndDay(current.data)) {
    return
  }
  const templates = await repos.workoutTemplates.list()
  const available = new Set(
    templates.filter((template) => !template.data.archived).map((template) => template.id),
  )
  const sessions = current.data.sessions.filter((session) => available.has(session.templateId))
  await repos.blocks.put(current.id, { ...current.data, status: 'done' })
  if (sessions.length === 0) {
    return
  }
  const settings = await loadSettings()
  const next = nextBlock({ ...current.data, sessions }, day, settings.weekStart)
  await repos.blocks.put(blockId(next.startDate), next)
}

/** Takes a deleted workout out of the week; the last one ends programming. */
export async function removeTemplateFromPlan(templateId: string): Promise<void> {
  const current = await activeBlock()
  if (!current) {
    return
  }
  const sessions = current.data.sessions.filter((session) => session.templateId !== templateId)
  if (sessions.length === current.data.sessions.length) {
    return
  }
  await repos.blocks.put(
    current.id,
    sessions.length === 0 ? { ...current.data, status: 'done' } : { ...current.data, sessions },
  )
}

async function decide(
  weekStart: Day,
  templateId: string,
  change: (current: PlannedSession) => PlannedSession,
): Promise<void> {
  const id = plannedSessionId(weekStart, templateId)
  const stored = await repos.plannedSessions.get(id)
  const next = change(stored?.data ?? { weekStart, templateId, status: 'planned' })
  if (next.status === 'planned' && next.date === undefined) {
    await repos.plannedSessions.remove(id)
    return
  }
  await repos.plannedSessions.put(id, next)
}

export async function skipSession(weekStart: Day, templateId: string, reason?: string): Promise<void> {
  await decide(weekStart, templateId, ({ skipReason: _old, ...current }) => {
    const text = reason?.trim()
    return text ? { ...current, status: 'skipped', skipReason: text } : { ...current, status: 'skipped' }
  })
}

/** Takes a skip back. */
export async function restoreSession(weekStart: Day, templateId: string): Promise<void> {
  await decide(weekStart, templateId, ({ skipReason: _old, ...current }) => ({
    ...current,
    status: 'planned',
  }))
}

/** Moves a session to another day of its week; without a date, back to its usual day. */
export async function moveSession(weekStart: Day, templateId: string, date?: Day): Promise<void> {
  await decide(weekStart, templateId, ({ date: _old, ...current }) =>
    date === undefined ? current : { ...current, date },
  )
}

export type PlannedWorkout = {
  plannedSessionId: string
  context: NonNullable<WorkoutLog['context']>
  exercises: WorkoutLog['exercises']
}

/**
 * A workout of this template on this day as the active plan prescribes it;
 * nothing when the template is not part of the plan or the day is outside the block.
 */
export async function plannedWorkout(
  template: Doc<WorkoutTemplate>,
  date: Day,
  finishedLogs: Doc<WorkoutLog>[],
): Promise<PlannedWorkout | undefined> {
  const block = await activeBlock()
  if (!block || !block.data.sessions.some((session) => session.templateId === template.id)) {
    return undefined
  }
  const week = blockWeek(block.data, date)
  if (!week) {
    return undefined
  }
  const [exerciseDocs, prefDocs, settings, profile, metrics] = await Promise.all([
    repos.exercises.list(),
    repos.exercisePrefs.list(),
    loadSettings(),
    loadProfile(),
    repos.bodyMetrics.list(),
  ])
  const bodyWeight = metrics
    .map((metric) => metric.data)
    .filter((metric) => metric.date <= date)
    .sort((a, b) => a.date.localeCompare(b.date))
    .at(-1)
  const prescribed = prescribeSession({
    template: template.data,
    logs: finishedLogs,
    exercises: new Map<string, Exercise>(exerciseDocs.map((doc) => [doc.id, doc.data])),
    prefs: new Map<string, ExercisePrefs>(prefDocs.map((doc) => [doc.data.exerciseId, doc.data])),
    increments: settings.increments,
    level: profile.strengthLevel,
    week,
    date,
    bodyWeightKg: bodyWeight?.weightKg,
  })
  const part = week.isDeload ? 'deload' : `tydzień ${week.index}`
  return {
    plannedSessionId: plannedSessionId(week.start, template.id),
    context: {
      label: `Blok ${block.data.index} · ${part}`,
      blockId: block.id,
      weekIndex: week.index,
      isDeload: week.isDeload,
    },
    exercises: prescribed.map((item) => item.logged),
  }
}
