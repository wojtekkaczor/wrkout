import Dexie, { type Table } from 'dexie'
import type { Doc, SupportedDocType } from '@/domain'

/** A document as stored locally: the envelope plus a flag for pending sync. */
export type StoredDoc<T = unknown> = Doc<T> & { dirty: 0 | 1 }

export type SyncState = {
  id: 'sync'
  cursor: number
  lastSyncAt?: number
  deviceId: string
}

export type LocalState = { key: string; value: number | string }

type DocTable = Table<StoredDoc, string>

/**
 * Local database. One table per document type; whole documents are stored
 * and only queried fields are indexed (docs/06-model-danych.md §7).
 * Add tables in a new `version()` step, never by editing an existing one.
 */
export class WrkoutDb extends Dexie {
  singletons!: DocTable
  exercises!: DocTable
  workoutTemplates!: DocTable
  workoutLogs!: DocTable
  runLogs!: DocTable
  exercisePrefs!: DocTable
  bodyMetrics!: DocTable
  blocks!: DocTable
  plannedSessions!: DocTable
  syncState!: Table<SyncState, string>
  /** Values that belong to this device only: never synced, never exported. */
  localState!: Table<LocalState, string>

  constructor(name = 'wrkout') {
    super(name)
    this.version(1).stores({
      singletons: 'id, dirty',
      syncState: 'id',
    })
    this.version(2).stores({
      exercises: 'id, dirty',
      workoutTemplates: 'id, dirty',
      workoutLogs: 'id, dirty, data.date',
      runLogs: 'id, dirty, data.date',
    })
    this.version(3).stores({
      exercisePrefs: 'id, dirty',
      bodyMetrics: 'id, dirty, data.date',
      localState: 'key',
    })
    this.version(4).stores({
      blocks: 'id, dirty',
      plannedSessions: 'id, dirty',
    })
  }
}

const TABLE_BY_TYPE = {
  settings: 'singletons',
  profile: 'singletons',
  block: 'blocks',
  plannedSession: 'plannedSessions',
  exercise: 'exercises',
  workoutTemplate: 'workoutTemplates',
  workoutLog: 'workoutLogs',
  runLog: 'runLogs',
  exercisePrefs: 'exercisePrefs',
  bodyMetric: 'bodyMetrics',
} as const satisfies Record<SupportedDocType, keyof WrkoutDb>

export function tableFor(database: WrkoutDb, type: SupportedDocType): DocTable {
  return database[TABLE_BY_TYPE[type]]
}

export const db = new WrkoutDb()
