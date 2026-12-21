import { useOutletContext } from 'react-router';

import type { Session } from '@/api/queries';

export interface ShellContext {
  session: Session & { tenant: NonNullable<Session['tenant']> };
}

/** Screens inside the shell always have a signed-in session with a chosen tenant. */
export function useShell(): ShellContext {
  return useOutletContext<ShellContext>();
}
