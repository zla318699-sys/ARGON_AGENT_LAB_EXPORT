import { CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';

import { cx } from './cx';

export type Tone = 'info' | 'success' | 'warning' | 'danger';

const TONES: Record<Tone, { box: string; Icon: typeof Info }> = {
  info: { box: 'bg-info-soft text-ink border-info/40', Icon: Info },
  success: { box: 'bg-success-soft text-ink border-success/40', Icon: CircleCheck },
  warning: { box: 'bg-warning-soft text-ink border-warning/40', Icon: TriangleAlert },
  danger: { box: 'bg-danger-soft text-ink border-danger/40', Icon: CircleAlert },
};

const ICON_TONE: Record<Tone, string> = {
  info: 'text-info',
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-danger',
};

/** Status never relies on colour alone: icon + text + colour (spec 9.4). */
export function Banner({
  tone = 'info',
  children,
  action,
  live = 'polite',
  className,
}: {
  tone?: Tone;
  children: ReactNode;
  action?: ReactNode;
  live?: 'polite' | 'assertive' | 'off';
  className?: string;
}) {
  const { box, Icon } = TONES[tone];
  return (
    <div
      role={live === 'assertive' ? 'alert' : live === 'polite' ? 'status' : undefined}
      className={cx('flex items-start gap-3 rounded-control border px-4 py-3', box, className)}
    >
      <Icon className={cx('mt-1 size-5 shrink-0', ICON_TONE[tone])} aria-hidden />
      <div className="min-w-0 flex-1 text-body">{children}</div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
