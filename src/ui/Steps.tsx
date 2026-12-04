/** Progress through a short sequence, one segment per step. */
export function Steps({ current, total, label }: { current: number; total: number; label: string }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={current}
      className="flex gap-1.5"
    >
      {Array.from({ length: total }, (_, index) => (
        <span
          key={index}
          className={[
            'h-1 flex-1 rounded-full transition-colors',
            index < current ? 'bg-accent' : 'bg-surface-2',
          ].join(' ')}
        />
      ))}
    </div>
  )
}
