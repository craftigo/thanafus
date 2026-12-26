import { create } from 'zustand'

/**
 * The code-letter coordinator signed in on this browser.
 *
 * Kept apart from the fest store on purpose: a coordinator never reads the festival
 * data. The only thing this browser holds is who they are and which gateway they serve,
 * and every list they see comes from coordinator_snapshot() in the database.
 */
export interface CoordinatorSession {
  id: string
  name: string
  email: string
  gateway: string
}

interface CoordinatorSessionState {
  session: CoordinatorSession | null
  signIn: (session: CoordinatorSession) => void
  signOut: () => void
}

export const useCoordinatorSession = create<CoordinatorSessionState>((set) => ({
  session: null,
  signIn: (session) => set({ session }),
  signOut: () => set({ session: null }),
}))
