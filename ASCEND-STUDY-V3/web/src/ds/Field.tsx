import { Eye, EyeOff } from 'lucide-react';
import { type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, useId, useState } from 'react';

import { cx } from './cx';

/** Shared look of text inputs and selects. It sets no width: each caller decides (cx does not merge
 * conflicting utilities, so a width here would silently beat the caller's). */
export const inputClass = cx(
  'block min-h-12 rounded-control border border-control-border bg-glass px-4 text-body text-ink',
  'placeholder:text-ink-muted transition-micro hover:border-ink-muted',
  'aria-invalid:border-danger focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus',
);

interface FieldShellProps {
  label: string;
  hint?: string | undefined;
  error?: string | undefined;
  children: (ids: { input: string; describedBy: string | undefined }) => ReactNode;
}

/** Label above, control, then hint and error under it, all wired with aria-describedby. */
export function FieldShell({ label, hint, error, children }: FieldShellProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined;
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-body font-medium text-ink">
        {label}
      </label>
      {children({ input: id, describedBy })}
      {error ? (
        <p id={errorId} className="text-meta font-medium text-danger">
          {error}
        </p>
      ) : null}
      {hint ? (
        <p id={hintId} className="text-meta text-ink-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  label: string;
  hint?: string | undefined;
  error?: string | undefined;
}

export function TextField({ label, hint, error, className, ...input }: TextFieldProps) {
  return (
    <FieldShell label={label} hint={hint} error={error}>
      {({ input: id, describedBy }) => (
        <input
          id={id}
          aria-describedby={describedBy}
          aria-invalid={error ? true : undefined}
          className={cx(inputClass, 'w-full', className)}
          {...input}
        />
      )}
    </FieldShell>
  );
}

export interface PasswordFieldProps extends Omit<TextFieldProps, 'type'> {
  showLabel: string;
  hideLabel: string;
}

/**
 * Passwords are typed left-to-right whatever the page direction. The show/hide button sits beside
 * the input (not on top of it), so no padding has to guess which side it is on.
 */
export function PasswordField({
  label,
  hint,
  error,
  showLabel,
  hideLabel,
  className,
  ...input
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  return (
    <FieldShell label={label} hint={hint} error={error}>
      {({ input: id, describedBy }) => (
        <div className="flex items-stretch gap-2">
          <input
            id={id}
            type={visible ? 'text' : 'password'}
            dir="ltr"
            aria-describedby={describedBy}
            aria-invalid={error ? true : undefined}
            // w-full keeps the input's intrinsic width (size=20 in the Arabic face, ~370 px) out of the
            // page's min-content: without it a 360 px phone scrolls sideways. flex-1 sets the real width.
            className={cx(inputClass, 'w-full min-w-0 flex-1 rtl:text-end', className)}
            {...input}
          />
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? hideLabel : showLabel}
            aria-pressed={visible}
            aria-controls={id}
            className="flex min-h-12 w-12 shrink-0 items-center justify-center rounded-control border border-control-border bg-glass text-ink-muted transition-micro hover:text-ink"
          >
            {visible ? <EyeOff className="size-5" aria-hidden /> : <Eye className="size-5" aria-hidden />}
          </button>
        </div>
      )}
    </FieldShell>
  );
}

export interface SelectFieldProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'id'> {
  label: string;
  hint?: string | undefined;
  error?: string | undefined;
}

/** A native select: the platform picker is the most accessible one on phones. */
export function SelectField({ label, hint, error, className, children, ...select }: SelectFieldProps) {
  return (
    <FieldShell label={label} hint={hint} error={error}>
      {({ input: id, describedBy }) => (
        <select
          id={id}
          aria-describedby={describedBy}
          aria-invalid={error ? true : undefined}
          className={cx(inputClass, 'w-full appearance-auto pe-3', className)}
          {...select}
        >
          {children}
        </select>
      )}
    </FieldShell>
  );
}
