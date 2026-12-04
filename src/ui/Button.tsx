import type { ButtonHTMLAttributes } from 'react'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  /**
   * `primary`: the one filled action of a screen. `secondary`: a quiet fill.
   * `plain`: text only. `danger`: text only, for deleting.
   */
  variant?: 'primary' | 'secondary' | 'plain' | 'danger'
}

export const BUTTON_VARIANTS = {
  primary: 'min-h-14 rounded-2xl bg-accent px-5 text-accent-contrast',
  secondary: 'min-h-12 rounded-xl bg-surface-2 px-4 text-text',
  plain: 'min-h-12 rounded-xl px-3 text-accent',
  danger: 'min-h-12 rounded-xl px-3 text-danger',
} as const

/** Classes of a button, for links that should look like one. */
export function buttonClass(variant: keyof typeof BUTTON_VARIANTS = 'primary', extra = ''): string {
  return [
    'inline-flex items-center justify-center text-body font-semibold transition-opacity active:opacity-80 disabled:opacity-40',
    BUTTON_VARIANTS[variant],
    extra,
  ].join(' ')
}

/** Touch targets are at least 48 px high (docs/04-ux-ui.md §6.5). */
export function Button({ variant = 'primary', className = '', type = 'button', ...rest }: ButtonProps) {
  return <button type={type} className={buttonClass(variant, className)} {...rest} />
}
