import { RadioGroup, Switch as RadixSwitch } from 'radix-ui';
import { useId } from 'react';

import { cx } from './cx';

export interface ChoiceOption<T extends string> {
  value: T;
  label: string;
  lang?: string;
}

/** A segmented single choice (Radix RadioGroup: arrow keys follow the reading direction). */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  hint,
}: {
  label: string;
  value: T;
  options: readonly ChoiceOption<T>[];
  onChange: (value: T) => void;
  hint?: string;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-2">
      <span id={`${id}-label`} className="text-body font-medium text-ink">
        {label}
      </span>
      <RadioGroup.Root
        aria-labelledby={`${id}-label`}
        aria-describedby={hint ? `${id}-hint` : undefined}
        value={value}
        onValueChange={(v) => onChange(v as T)}
        orientation="horizontal"
        className="inline-flex w-fit flex-wrap gap-1 rounded-control border border-control-border bg-glass p-1"
      >
        {options.map((option) => (
          <RadioGroup.Item
            key={option.value}
            value={option.value}
            lang={option.lang}
            className={cx(
              'min-h-10 min-w-16 rounded-[10px] px-4 text-body text-ink-muted transition-micro',
              // Selected reads like the current page in the sidebar: a soft tint, a crisp accent ring
              // (3:1 or more against the track) and medium weight. The solid accent fill stays for the
              // one primary action on the screen (spec 9.4: accent is 10% of the screen).
              'hover:text-ink data-[state=checked]:bg-accent-soft data-[state=checked]:font-medium data-[state=checked]:text-ink',
              'data-[state=checked]:ring-1 data-[state=checked]:ring-accent',
            )}
          >
            {option.label}
          </RadioGroup.Item>
        ))}
      </RadioGroup.Root>
      {hint ? (
        <p id={`${id}-hint`} className="text-meta text-ink-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function Toggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-6">
      <div className="flex min-w-0 flex-col gap-1">
        <label htmlFor={id} className="text-body font-medium text-ink">
          {label}
        </label>
        {hint ? (
          <p id={`${id}-hint`} className="text-meta text-ink-muted">
            {hint}
          </p>
        ) : null}
      </div>
      <RadixSwitch.Root
        id={id}
        checked={checked}
        onCheckedChange={onChange}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className={cx(
          'relative mt-1 inline-flex h-8 w-14 shrink-0 items-center rounded-full border border-control-border transition-micro',
          'bg-glass data-[state=checked]:border-accent data-[state=checked]:bg-accent',
          // 44px touch target around the 32px track
          "before:absolute before:-inset-1.5 before:content-['']",
        )}
      >
        <RadixSwitch.Thumb
          className={cx(
            'block size-6 rounded-full bg-ink-muted shadow transition-micro',
            'translate-x-1 data-[state=checked]:translate-x-7 data-[state=checked]:bg-accent-ink',
            'rtl:-translate-x-1 rtl:data-[state=checked]:-translate-x-7',
          )}
        />
      </RadixSwitch.Root>
    </div>
  );
}
