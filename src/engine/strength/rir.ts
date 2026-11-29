import type { Level, Tier } from '@/domain'
import { ENGINE } from '../config'

export type BlockWeekRef = {
  /** 1-based week of the block; the deload week is `workWeeks + 1`. */
  index: number
  workWeeks: number
  isDeload: boolean
}

/**
 * Target reps in reserve for one exercise in one week of a block
 * (docs/03-silnik-treningowy.md §3). Main and supplementary lifts follow the
 * compound schedule, accessory work the isolation one. A slot with its own
 * target ends the block on it and starts two higher.
 */
export function targetRir(input: {
  tier: Tier | undefined
  week: BlockWeekRef
  level: Level
  slotRir?: number
}): number {
  const { rir } = ENGINE.block
  if (input.week.isDeload) {
    return rir.deload
  }
  const schedule = input.tier === 'accessory' ? rir.isolation : rir.compound
  let start: number = schedule.start
  let end: number = input.level === 'beginner' ? schedule.beginnerEnd : schedule.end
  if (input.slotRir !== undefined) {
    end = input.slotRir
    start = Math.max(end, Math.min(end + rir.slotSpan, rir.max))
  }
  const { workWeeks } = input.week
  const week = Math.min(Math.max(input.week.index, 1), workWeeks)
  if (workWeeks <= 1) {
    return end
  }
  return Math.round(start - ((start - end) * (week - 1)) / (workWeeks - 1))
}
