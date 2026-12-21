/**
 * Why the last session stopped, kept in memory only (never in web storage).
 *
 * When the server says a session ended (timed out, or revoked by a password or role change), every
 * screen that needs a session sends the person to the session-ended page instead of a bare sign-in
 * form. A new sign-in clears it.
 */
import { create } from 'zustand';

interface SessionEnd {
  ended: boolean;
  markEnded: () => void;
  reset: () => void;
}

export const useSessionEnd = create<SessionEnd>()((set) => ({
  ended: false,
  markEnded: () => set({ ended: true }),
  reset: () => set({ ended: false }),
}));
