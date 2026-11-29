import { describe, expect, it } from 'vitest'
import { reasonText } from './reasonText'

const plain = (text: string) => text.replace(/\s/g, ' ')

describe('reasonText', () => {
  it('explains a progression with last time’s numbers', () => {
    expect(
      plain(reasonText({ code: 'ADD_REPS', params: { lastWeightKg: 80, lastReps: '8, 8, 7' } })),
    ).toBe('Ostatnio 80 kg × 8, 8, 7. Dziś po jednym powtórzeniu więcej.')
    expect(
      plain(
        reasonText({
          code: 'ADD_WEIGHT',
          params: { lastWeightKg: 80, lastReps: '10, 10, 10', deltaKg: 2.5 },
        }),
      ),
    ).toBe('Ostatnio 80 kg × 10, 10, 10: góra zakresu. Dokładamy 2,5 kg.')
    expect(plain(reasonText({ code: 'ADD_REPS', params: { lastReps: '7, 7, 6' } }))).toBe(
      'Ostatnio 7, 7, 6. Dziś po jednym powtórzeniu więcej.',
    )
  })

  it('explains calibration, block start and a return from a break', () => {
    expect(reasonText({ code: 'CALIBRATE', params: { reps: 10, rir: 2 } })).toBe(
      'Pierwszy raz. Dobierz ciężar na około 10 powtórzeń z zapasem 2.',
    )
    expect(plain(reasonText({ code: 'BLOCK_START', params: { deltaKg: -5, rir: 3 } }))).toBe(
      'Początek bloku: większy zapas, dlatego 5 kg lżej.',
    )
    expect(reasonText({ code: 'BLOCK_START', params: { deltaKg: 0 } })).toBe(
      'Początek bloku: ten sam ciężar, większy zapas.',
    )
    expect(reasonText({ code: 'RETURN_FROM_BREAK', params: { weeks: 5, pct: 15 } })).toBe(
      'Wracasz po 5 tygodniach. Zaczynamy 15% lżej.',
    )
  })

  it('speaks of seconds for timed work', () => {
    expect(
      reasonText({ code: 'ADD_REPS', params: { lastReps: '40, 40' } }, { timed: true }),
    ).toBe('Ostatnio 40, 40 s. Dziś po 5 s dłużej.')
  })

  it('adds a note when the exercise has stalled', () => {
    const text = reasonText({ code: 'HOLD_HARD', params: { lastReps: '8', stalledFor: 4 } })
    expect(text).toContain('Powtarzamy.')
    expect(text).toContain('Od 4 treningów bez postępu')
    expect(reasonText({ code: 'UNKNOWN', params: {} })).toBe('')
  })
})
