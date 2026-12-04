import type { ReactNode } from 'react'
import { Link } from 'react-router'

type ScreenProps = {
  title: string
  /** A quiet line above the title: the date, the block and week. */
  eyebrow?: string
  subtitle?: string
  /** Link shown above the title on detail screens. */
  back?: { to: string; label: string }
  children: ReactNode
}

/**
 * Page frame: the title, then the content in groups with generous space
 * between them (docs/04-ux-ui.md §6.4). Tab roots get the large title,
 * detail screens a smaller one under their back link.
 */
export function Screen({ title, eyebrow, subtitle, back, children }: ScreenProps) {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-7 px-4 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))]">
      <header className="flex flex-col">
        {back ? (
          <Link
            to={back.to}
            className="-ml-1 inline-flex min-h-11 items-center self-start text-body text-accent"
          >
            ‹ {back.label}
          </Link>
        ) : null}
        {eyebrow ? <p className="text-caption font-medium text-muted">{eyebrow}</p> : null}
        <h1 className={back ? 'text-title-sm' : 'text-title'}>{title}</h1>
        {subtitle ? <p className="mt-1 text-sub text-muted">{subtitle}</p> : null}
      </header>
      {children}
    </div>
  )
}
