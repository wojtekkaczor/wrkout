import type { Exercise } from '@/domain'
import type { PrescribedExercise } from '@/engine'
import { reasonText } from '@/features/session/reasonText'
import { describeSets } from '@/ui'

type PrescriptionListProps = {
  items: PrescribedExercise[]
  exercises: Map<string, Exercise>
  /** Shows the engine's reason under each exercise. */
  reasons?: boolean
}

/** The exercises of a session with the numbers the engine prescribes. */
export function PrescriptionList({ items, exercises, reasons = false }: PrescriptionListProps) {
  if (items.length === 0) {
    return <p className="text-caption text-muted">Ten trening nie ma jeszcze ćwiczeń.</p>
  }
  return (
    <ul className="flex flex-col gap-2">
      {items.map(({ slot, prescription, logged }) => {
        const exercise = exercises.get(slot.exerciseId)
        const calibrating = prescription.reason.code === 'CALIBRATE'
        const why = reasons ? reasonText(logged.prescription?.reason ?? prescription.reason, {
          timed: exercise?.measure === 'time',
        }) : ''
        return (
          <li key={slot.id}>
            <p className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 text-body [overflow-wrap:anywhere]">
                {exercise?.name ?? 'Nieznane ćwiczenie'}
              </span>
              <span className="tabular shrink-0 text-caption text-muted">
                {calibrating ? 'dobierz ciężar · ' : ''}
                {describeSets(logged.sets)}
                {prescription.targetRir !== undefined ? ` · zapas ${prescription.targetRir}` : ''}
              </span>
            </p>
            {why ? <p className="text-caption text-muted [overflow-wrap:anywhere]">{why}</p> : null}
          </li>
        )
      })}
    </ul>
  )
}
