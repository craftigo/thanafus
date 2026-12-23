import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, RefreshCw } from 'lucide-react'
import { useFestStore } from '@/store/useFestStore'
import { cn } from '@/utils/cn'

/**
 * A college's roster is saved to the shared database, not just to the browser.
 * When a save does not get through, the college hears it here and can send it
 * again — the students stay on this device until it does.
 */
export const RosterSyncBanner: React.FC<{ light?: boolean }> = ({ light }) => {
  const role = useFestStore((state) => state.authenticatedRole)
  const rosterSync = useFestStore((state) => state.rosterSync)
  const retryRosterSync = useFestStore((state) => state.retryRosterSync)

  const [retrying, setRetrying] = useState(false)

  if (role !== 'college_leader') return null
  if (rosterSync.status !== 'failed') return null

  return (
    <div
      className={cn(
        'mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-[11px] font-semibold',
        light
          ? 'border-[#EF4E26]/70 bg-rose-100/80 text-[#C13C1B]'
          : 'border-[#EF4E26]/35 bg-[#EF4E26]/12 text-[#C13C1B]',
      )}
      role="alert"
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
        <span>
          <strong>Roster not saved to the shared database.</strong> {rosterSync.message}
        </span>
        <span className="opacity-80">
          The students you added or changed are still in this browser — send them again with Retry.
        </span>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => {
            setRetrying(true)
            void retryRosterSync().finally(() => setRetrying(false))
          }}
          disabled={retrying}
          className={cn(
            'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-bold transition cursor-pointer disabled:opacity-50',
            light
              ? 'border-rose-900/30 bg-white/60 hover:bg-white/90'
              : 'border-[#EF4E26]/40 bg-white/5 hover:bg-white/15',
          )}
        >
          <RefreshCw className={cn('w-3 h-3', retrying && 'animate-spin')} />
          {retrying ? 'Saving' : 'Retry save'}
        </button>
        <Link to="/login" className="rounded-full px-2 py-1 text-[10px] font-bold underline underline-offset-2">
          Sign in again
        </Link>
      </div>
    </div>
  )
}
