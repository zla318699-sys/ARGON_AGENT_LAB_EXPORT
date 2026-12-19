/*
  ASCEND design system, Phase 1. Dumb parts: props in, callbacks out, no
  fetching, routing or translation. Colours and sizes come from tokens only.
*/
import {
  forwardRef,
  useId,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
} from 'react';

const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ');

const pressable =
  'inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-[var(--radius-control)] px-4 text-sm font-semibold ' +
  'transition-[transform,opacity,background-color] duration-[var(--duration-micro)] ease-[var(--ease-out)] ' +
  'active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-55 disabled:active:scale-100';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'quiet';
  pending?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', pending = false, disabled, className, children, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      className={cx(
        pressable,
        variant === 'primary' ? 'bg-accent text-accent-ink' : 'border border-glass-border bg-glass text-ink',
        className,
      )}
      disabled={disabled || pending}
      aria-busy={pending || undefined}
      {...rest}
    >
      {pending && <Spinner />}
      {children}
    </button>
  );
});

export function Spinner() {
  return (
    <span
      aria-hidden="true"
      className="inline-block size-4 animate-spin rounded-full border-2 border-current border-e-transparent motion-reduce:animate-none"
    />
  );
}

export function GlassCard({ className, ...rest }: HTMLAttributes<HTMLElement>) {
  return <section className={cx('glass p-5 @container', className)} {...rest} />;
}

export interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
}

export function TextField({ label, className, ...rest }: TextFieldProps) {
  const id = useId();
  return (
    <div className={cx('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-sm font-medium text-ink-muted">
        {label}
      </label>
      <input
        id={id}
        className="min-h-12 rounded-[var(--radius-control)] border border-glass-border bg-glass-strong px-4 text-base text-ink placeholder:text-ink-muted"
        {...rest}
      />
    </div>
  );
}

export function Badge({
  tone = 'accent',
  children,
}: {
  tone?: 'accent' | 'secondary' | 'danger';
  children: ReactNode;
}) {
  const tones = {
    accent: 'bg-accent-soft text-ink',
    secondary: 'border border-glass-border text-ink',
    danger: 'bg-danger-soft text-danger',
  } as const;
  return (
    <span className={cx('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold', tones[tone])}>
      {children}
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cx('skeleton', className)} />;
}

/** A polite live region; screen readers announce what it shows. */
export function Notice({ tone = 'info', children }: { tone?: 'info' | 'danger'; children: ReactNode }) {
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={cx(
        'rounded-[var(--radius-control)] px-4 py-3 text-sm',
        tone === 'danger' ? 'bg-danger-soft text-danger' : 'bg-accent-soft text-ink',
      )}
    >
      {children}
    </div>
  );
}
