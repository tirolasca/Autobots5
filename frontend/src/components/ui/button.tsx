import { Loader2 } from 'lucide-react'
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { cn } from '@/lib/cn'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline'
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon'

const variants: Record<ButtonVariant, string> = {
  primary:
    'relative overflow-hidden bg-gradient-to-b from-primary-hover to-primary text-primary-fg shadow-[0_1px_0_0_rgb(255_255_255/0.18)_inset,0_6px_16px_-6px_var(--primary)] hover:brightness-110 hover:shadow-[0_1px_0_0_rgb(255_255_255/0.22)_inset,0_10px_24px_-6px_var(--primary)] active:scale-[0.98] border border-transparent before:absolute before:inset-y-0 before:left-0 before:w-1/3 before:-translate-x-[120%] before:bg-white/25 before:content-[\'\'] hover:before:animate-shine',
  secondary: 'bg-elevated text-fg border border-border-strong hover:bg-surface-2 hover:border-fg-subtle/60 active:scale-[0.98]',
  outline: 'bg-transparent text-fg border border-border-strong hover:bg-surface-2',
  ghost: 'bg-transparent text-fg-muted border border-transparent hover:bg-surface-2 hover:text-fg',
  danger: 'bg-danger text-white border border-transparent shadow-[0_6px_16px_-6px_var(--danger)] hover:brightness-110 active:scale-[0.98]',
}
const sizes: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-[13px] gap-1.5',
  md: 'h-9 px-3.5 text-sm gap-2',
  lg: 'h-11 px-5 text-sm gap-2',
  icon: 'h-9 w-9 justify-center',
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  loading?: boolean
  icon?: ReactNode
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', loading, icon, className, children, disabled, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        'inline-flex select-none items-center whitespace-nowrap rounded-md font-medium transition-[background,border-color,color,transform,filter,box-shadow] duration-150 disabled:pointer-events-none disabled:opacity-50',
        variants[variant],
        sizes[size],
        className,
      )}
      {...rest}
    >
      {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  )
})
