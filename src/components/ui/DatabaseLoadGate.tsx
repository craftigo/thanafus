import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, Database, Loader2, LogIn, RefreshCw } from 'lucide-react'
import { bootstrapFestSync, retryFestSync, useFestStore } from '@/store/useFestStore'
import { isSupabaseConfigured } from '@/utils/supabase'
import { cn } from '@/utils/cn'
import type { DemoRole } from '@/types'

/**
 * A dashboard may only draw numbers once the shared database has answered.
 *
 * The leader Home and the admin Overview used to render whatever this browser had
 * saved while the first read was still running, or after it had failed. A browser
 * with no saved copy therefore printed "Participants 0" and "0/45" as if the college
 * had nothing, while another browser on the same account showed 11 and 28/45.
 *
 * Now: loading until the first read lands, an explicit "could not load" panel with
 * Retry when it does not, and a loud banner if a later refresh fails. The saved copy
 * is only ever shown when the person asks for it, and it says so on every screen.
 */
const DATABASE_ROLES: DemoRole[] = ['super_admin', 'college_leader']
const SHOW_SAVED_COPY_KEY = 'thanafus-show-saved-copy'

function clockOf(ms: number | null): string {
  if (!ms) return ''
  try {
    return new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  } catch {
    return ''
  }
}

const cardClass = (light: boolean) => cn('rounded-3xl p-6 sm:p-8', light ? 'tf-card-light' : 'tf-card-dark')
const mutedClass = (light: boolean) => (light ? 'text-[#6B6A73]' : 'text-[#5C5B63]')

const Spinner: React.FC<{ light: boolean }> = ({ light }) => (
  <Loader2 className={cn('h-5 w-5 animate-spin', light ? 'text-[#2B388E]' : 'text-[#2B388E]')} />
)

const RetryButton: React.FC<{ light: boolean; busy: boolean; onClick: () => void }> = ({ light, busy, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={busy}
    className={cn(
      'inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-bold transition cursor-pointer disabled:opacity-60',
      light
        ? 'border-[#231F20]/15 bg-white text-[#231F20] hover:bg-[#F2F4F9]'
        : 'border-white/[0.14] bg-white/[0.06] text-[#2F3038] hover:bg-white/[0.12]',
    )}
  >
    {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
    {busy ? 'Retrying…' : 'Retry now'}
  </button>
)

export const DatabaseLoadGate: React.FC<{ light: boolean; children: React.ReactNode }> = ({ light, children }) => {
  const role = useFestStore((s) => s.authenticatedRole)
  const sync = useFestStore((s) => s.remoteSync)
  const participantCount = useFestStore((s) => s.participants.length)
  const registrationCount = useFestStore((s) => s.registrations.length)
  const [showSavedCopy, setShowSavedCopy] = useState(false)

  useEffect(() => {
    try {
      if (window.sessionStorage.getItem(SHOW_SAVED_COPY_KEY) === '1') setShowSavedCopy(true)
    } catch {
      // Storage unavailable: the gate simply keeps waiting.
    }
  }, [])

  const gated = isSupabaseConfigured && role !== null && DATABASE_ROLES.includes(role)

  useEffect(() => {
    if (!gated) return
    if (useFestStore.getState().remoteSync.phase === 'idle') void bootstrapFestSync()
  }, [gated])

  if (!gated) return <>{children}</>

  const busy = sync.phase === 'loading' || sync.phase === 'idle'
  const savedCopyHasData = participantCount > 0 || registrationCount > 0
  const loadedAt = clockOf(sync.lastSuccessAt)

  const useSavedCopy = () => {
    setShowSavedCopy(true)
    try {
      window.sessionStorage.setItem(SHOW_SAVED_COPY_KEY, '1')
    } catch {
      // Still shown for this page view.
    }
  }
  const stopUsingSavedCopy = () => {
    setShowSavedCopy(false)
    try {
      window.sessionStorage.removeItem(SHOW_SAVED_COPY_KEY)
    } catch {
      // ignore
    }
  }

  const staleBanner = (text: string) => (
    <div
      role="status"
      className={cn(
        'mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-[11px] font-semibold',
        light
          ? 'border-[#B26A0B]/40 bg-[#FDF1DC]/80 text-[#B26A0B]'
          : 'border-[#F5A21F]/40 bg-[#F5A21F]/12 text-[#B26A0B]',
      )}
    >
      <span className="flex flex-wrap items-center gap-1.5">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
        {text}
      </span>
      <RetryButton light={light} busy={busy} onClick={() => void retryFestSync()} />
    </div>
  )

  // The shared row (or this college's slice of it) is on screen.
  if (sync.phase === 'ready' && sync.authoritative) {
    return (
      <>
        {sync.error
          ? staleBanner(
              `Showing the shared data loaded at ${loadedAt || 'the last successful sync'}. The latest refresh failed (${sync.error}).`,
            )
          : null}
        {children}
      </>
    )
  }

  // Only the public view answered. It carries no entries, so it can never stand in
  // for a college's own panel.
  if (sync.phase === 'ready' && !sync.authoritative) {
    if (role === 'college_leader') {
      return (
        <div className={cardClass(light)}>
          <div className="mx-auto max-w-md space-y-3 text-center">
            <LogIn className={cn('mx-auto h-6 w-6', light ? 'text-[#B26A0B]' : 'text-[#B26A0B]')} />
            <h2 className="font-heading text-lg font-extrabold">This browser is not signed in to the database</h2>
            <p className={cn('text-xs leading-relaxed', mutedClass(light))}>
              The panel is not showing your roster or entries, because the database would not recognise this
              browser. Your college's data is safe. Sign in again to load it.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 rounded-full tf-gradient-pill px-4 py-2 text-xs font-bold"
              >
                <LogIn className="h-3.5 w-3.5" /> Sign in again
              </Link>
              <RetryButton light={light} busy={busy} onClick={() => void retryFestSync()} />
            </div>
          </div>
        </div>
      )
    }
    // An admin deliberately keeps a working copy while signed out; it just has to say so.
    return (
      <>
        {staleBanner(
          'This browser is not signed in to the shared database, so the entries below are its own working copy.',
        )}
        {children}
      </>
    )
  }

  if (sync.phase === 'failed') {
    if (showSavedCopy && savedCopyHasData) {
      return (
        <>
          <div
            role="status"
            className={cn(
              'mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-[11px] font-semibold',
              light
                ? 'border-[#B91C1C]/40 bg-[#FEE2E2]/80 text-[#7F1D1D]'
                : 'border-[#EF4E26]/45 bg-[#EF4E26]/12 text-[#FECACA]',
            )}
          >
            <span className="flex flex-wrap items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              Showing this browser's saved copy, not the shared database. It may be out of date.
            </span>
            <span className="flex items-center gap-1.5">
              <RetryButton light={light} busy={busy} onClick={() => void retryFestSync()} />
              <button
                type="button"
                onClick={stopUsingSavedCopy}
                className="rounded-full px-2 py-1 text-[10px] font-bold underline underline-offset-2 cursor-pointer"
              >
                Hide it
              </button>
            </span>
          </div>
          {children}
        </>
      )
    }
    return (
      <div className={cardClass(light)}>
        <div className="mx-auto max-w-md space-y-3 text-center">
          <AlertTriangle className={cn('mx-auto h-6 w-6', light ? 'text-[#B26A0B]' : 'text-[#B26A0B]')} />
          <h2 className="font-heading text-lg font-extrabold">Could not load from the database</h2>
          <p className={cn('text-xs leading-relaxed', mutedClass(light))}>
            Nothing on this page has been filled in from this browser, so no number here is out of date. It
            keeps retrying on its own.
          </p>
          {sync.error ? (
            <p className={cn('text-[11px] font-mono break-words', mutedClass(light))}>{sync.error}</p>
          ) : null}
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <RetryButton light={light} busy={busy} onClick={() => void retryFestSync()} />
            {savedCopyHasData ? (
              <button
                type="button"
                onClick={useSavedCopy}
                className={cn(
                  'rounded-full border px-4 py-2 text-xs font-semibold cursor-pointer transition',
                  light
                    ? 'border-[#231F20]/15 text-[#231F20] hover:bg-[#F2F4F9]'
                    : 'border-white/[0.14] text-[#3A3A40] hover:bg-white/[0.08]',
                )}
              >
                Show this browser's saved copy ({participantCount} students, {registrationCount} entries)
              </button>
            ) : null}
          </div>
        </div>
      </div>
    )
  }

  // First read still running: no numbers at all until it lands.
  return (
    <div className={cardClass(light)}>
      <div className="mx-auto max-w-md space-y-3 text-center">
        <Database className={cn('mx-auto h-6 w-6', light ? 'text-[#2B388E]' : 'text-[#2B388E]')} />
        <h2 className="font-heading text-lg font-extrabold flex items-center justify-center gap-2">
          <Spinner light={light} /> Loading from the database…
        </h2>
        <p className={cn('text-xs leading-relaxed', mutedClass(light))}>
          {role === 'college_leader'
            ? "Fetching this college's roster and entries from the shared database."
            : 'Fetching colleges, entries and results from the shared database.'}
        </p>
        <div className="space-y-2 pt-2" aria-hidden="true">
          <div className={cn('h-3 w-2/3 mx-auto animate-pulse rounded-full', light ? 'bg-[#DCDEE7]' : 'bg-white/[0.08]')} />
          <div className={cn('h-3 w-1/2 mx-auto animate-pulse rounded-full', light ? 'bg-[#DCDEE7]' : 'bg-white/[0.08]')} />
        </div>
      </div>
    </div>
  )
}
