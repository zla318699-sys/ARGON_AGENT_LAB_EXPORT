import type { ButtonHTMLAttributes, ReactNode } from 'react';

import { cx } from './cx';
import { Spinner } from './Spinner';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
/** `icon`: a 44 px square for icon-only buttons, which must carry an aria-label. */
export type ButtonSize = 'md' | 'lg' | 'icon';

const SIZES: Record<ButtonSize, string> = {
  md: 'min-h-11 px-5 text-body',
  lg: 'min-h-12 px-6 text-lead',
  icon: 'size-11 shrink-0',
};

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-accent-ink hover:brightness-110 active:brightness-95',
  secondary: 'glass-bar text-ink hover:bg-glass-highlight/40',
  ghost: 'text-ink hover:bg-glass active:bg-glass-strong',
  danger: 'border border-danger/50 bg-danger-soft text-danger hover:bg-danger/15',
};

/** Button look for anything clickable, including router links that move to another screen. */
export function buttonClass({
  variant = 'primary',
  size = 'md',
  className,
}: { variant?: ButtonVariant; size?: ButtonSize; className?: string | undefined } = {}): string {
  return cx(
    'inline-flex items-center justify-center gap-2 rounded-control font-medium transition-micro select-none',
    'active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-55 disabled:active:scale-100',
    SIZES[size],
    VARIANTS[variant],
    className,
  );
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: ReactNode;
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  className,
  children,
  disabled,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClass({ variant, size, className })}
      {...rest}
    >
      {loading ? <Spinner /> : icon}
      {children}
    </button>
  );
}
