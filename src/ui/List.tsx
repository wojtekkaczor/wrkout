import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { ChevronIcon } from './icons'

/**
 * A grouped list: one filled surface, rows separated by a hairline. The
 * container for rows of the same kind, such as workouts, history or settings
 * (docs/04-ux-ui.md §6.4).
 */
export function List({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <ul aria-label={label} className="divide-y divide-border overflow-hidden rounded-2xl bg-surface">
      {children}
    </ul>
  )
}

type RowProps = {
  title: ReactNode
  /** A quiet line under the title. */
  detail?: ReactNode
  /** Shown at the trailing edge, e.g. a value or a date. */
  value?: ReactNode
  /** Where the row leads; it then gets a chevron. */
  to?: string
  onClick?: () => void
  disabled?: boolean
  /** Text of the row for assistive technology, when the title alone is not enough. */
  label?: string
}

const rowClass = 'flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left disabled:opacity-40'

/** One row of a grouped list: a link, a button or plain content. */
export function Row({ title, detail, value, to, onClick, disabled, label }: RowProps) {
  const content = (
    <>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-body [overflow-wrap:anywhere]">{title}</span>
        {detail ? <span className="text-caption text-muted">{detail}</span> : null}
      </span>
      {value ? <span className="tabular shrink-0 text-sub text-muted">{value}</span> : null}
      {to || onClick ? <ChevronIcon /> : null}
    </>
  )
  if (to) {
    return (
      <li>
        <Link to={to} aria-label={label} className={rowClass}>
          {content}
        </Link>
      </li>
    )
  }
  if (onClick) {
    return (
      <li>
        <button type="button" aria-label={label} disabled={disabled} onClick={onClick} className={rowClass}>
          {content}
        </button>
      </li>
    )
  }
  return <li className={rowClass}>{content}</li>
}
