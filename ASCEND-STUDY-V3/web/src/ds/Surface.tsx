import type { HTMLAttributes } from 'react';

import { cx } from './cx';

/** The glass material. Never nest more than two (spec 9.5). */
export function Surface({ className, ...rest }: HTMLAttributes<HTMLElement>) {
  return <section className={cx('glass p-5 sm:p-7', className)} {...rest} />;
}
