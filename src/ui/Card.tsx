import type { ReactNode } from 'react'

type CardProps = {
  /** Label of the group; it stands above the surface, not inside it. */
  title?: string
  /** A larger heading, for the main sections of a screen. */
  prominent?: boolean
  /** The content sits straight on the page: for charts, stats and lone controls. */
  plain?: boolean
  children: ReactNode
}

/**
 * A group of related content. The level is shown by the fill alone, without a
 * border or shadow, and groups are never nested (docs/04-ux-ui.md §6.4).
 */
export function Card({ title, prominent = false, plain = false, children }: CardProps) {
  return (
    <section className="flex flex-col gap-2">
      {title ? (
        <h2
          className={
            prominent ? 'px-1 text-headline' : 'px-1 text-caption font-semibold text-muted'
          }
        >
          {title}
        </h2>
      ) : null}
      <div className={plain ? '' : 'rounded-2xl bg-surface p-4'}>{children}</div>
    </section>
  )
}
