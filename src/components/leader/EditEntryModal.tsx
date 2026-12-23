import React, { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, Check, Loader2, UserRound } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { StudentAvatar, studentCategoryLabel } from '@/components/leader/StudentProfilePanel'
import { cn } from '@/utils/cn'
import type { AgeCategory, EventItem, Participant, Registration } from '@/types'
import type { LeaderEntryPatch, ParticipationLimits } from '@/store/useFestStore'

/**
 * One entry, changed in place: the event, the artists, the captain and the team name.
 * It is the same dialog for a college leader and for the admin; the caller decides
 * whether the event may change and how the change is saved.
 *
 * Nothing is written until Save, and the save goes to the database first, so a window
 * that closed in the meantime shows up here instead of pretending the change landed.
 */
export const EditEntryModal: React.FC<{
  open: boolean
  light: boolean
  registration: Registration
  roster: Participant[]
  registrations: Registration[]
  events: EventItem[]
  limits: ParticipationLimits
  /** Whether the event itself may change; the database re-checks the move either way. */
  allowEventChange?: boolean
  onCancel: () => void
  onSave: (patch: LeaderEntryPatch) => Promise<{ ok: boolean; error?: string }>
}> = ({
  open,
  light,
  registration,
  roster,
  registrations,
  events,
  limits,
  allowEventChange = true,
  onCancel,
  onSave,
}) => {
  const [eventId, setEventId] = useState(registration.eventId)
  const [selectedIds, setSelectedIds] = useState<string[]>(registration.participantIds)
  const [captainId, setCaptainId] = useState<string>(registration.captainId ?? registration.participantIds[0] ?? '')
  const [teamName, setTeamName] = useState(registration.teamName ?? '')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setEventId(registration.eventId)
    setSelectedIds(registration.participantIds)
    setCaptainId(registration.captainId ?? registration.participantIds[0] ?? '')
    setTeamName(registration.teamName ?? '')
    setError(null)
    setSaving(false)
  }, [open, registration])

  const event = events.find((e) => e.id === eventId)
  const isGroup = event ? event.participationType !== 'individual' : false
  const maxMembers = event?.maxMembers ?? 99
  const minMembers = event?.minMembers ?? 1
  const isHifzEvent = (title: string) => /\bhifz\b/i.test(title)

  /** Why this student cannot be put on this entry, counting their other entries only. */
  const blockedReasonOf = (student: Participant): string | null => {
    if (event && !event.ageCategories.includes('general') && !event.ageCategories.includes(student.ageCategory)) {
      return `Only ${event.ageCategories.map((c: AgeCategory) => studentCategoryLabel(c)).join('/')} eligible`
    }
    const others = registrations.filter(
      (r) => r.id !== registration.id && r.status !== 'rejected' && r.participantIds.includes(student.id),
    )
    const individual = others.filter(
      (r) => events.find((e) => e.id === r.eventId)?.participationType === 'individual',
    ).length
    const group = others.filter((r) => {
      const ev = events.find((e) => e.id === r.eventId)
      return ev && ev.participationType !== 'individual'
    }).length
    const hifz = others.filter((r) => {
      const ev = events.find((e) => e.id === r.eventId)
      return ev ? isHifzEvent(ev.title) : false
    }).length

    if (event?.participationType === 'individual' && limits.maxIndividualPerStudent > 0 && individual >= limits.maxIndividualPerStudent) {
      return `Limit reached (${limits.maxIndividualPerStudent} individual items)`
    }
    if (event && event.participationType !== 'individual' && limits.maxGroupPerStudent > 0 && group >= limits.maxGroupPerStudent) {
      return `Limit reached (${limits.maxGroupPerStudent} group items)`
    }
    if (event && isHifzEvent(event.title) && limits.maxHifzPerStudent > 0 && hifz >= limits.maxHifzPerStudent) {
      return 'Limit reached (1 Hifz item)'
    }
    return null
  }

  const changeEvent = (nextId: string) => {
    setError(null)
    const next = events.find((e) => e.id === nextId)
    setEventId(nextId)
    if (!next) return
    // A new event can have a smaller team or a different age group, so the artists
    // are checked again and anything that no longer fits comes off.
    setSelectedIds((prev) => {
      const kept = prev
        .map((id) => roster.find((p) => p.id === id))
        .filter((p): p is Participant => Boolean(p))
        .filter(
          (p) =>
            next.ageCategories.includes('general') ||
            next.ageCategories.includes(p.ageCategory),
        )
        .slice(0, next.maxMembers)
        .map((p) => p.id)
      if (kept.length !== prev.length) {
        setError(
          `${kept.length} of ${prev.length} artists still fit ${next.title} (${next.ageCategories
            .map((c) => studentCategoryLabel(c))
            .join('/')}, max ${next.maxMembers}). Check the team before saving.`,
        )
      }
      if (!kept.includes(captainId)) setCaptainId(kept[0] ?? '')
      return kept
    })
  }

  const toggle = (student: Participant) => {
    setError(null)
    setSelectedIds((prev) => {
      if (prev.includes(student.id)) {
        const next = prev.filter((id) => id !== student.id)
        if (captainId === student.id) setCaptainId(next[0] ?? '')
        return next
      }
      if (prev.length >= maxMembers) {
        setError(`${event?.title ?? 'This event'} allows at most ${maxMembers} artist${maxMembers === 1 ? '' : 's'}.`)
        return prev
      }
      const reason = blockedReasonOf(student)
      if (reason) {
        setError(`${student.fullName}: ${reason}`)
        return prev
      }
      return [...prev, student.id]
    })
  }

  const selectedStudents = useMemo(
    () => selectedIds.map((id) => roster.find((p) => p.id === id)).filter((p): p is Participant => Boolean(p)),
    [selectedIds, roster],
  )

  const handleSave = async () => {
    setError(null)
    if (!event) {
      setError('Pick the event this entry belongs to.')
      return
    }
    if (selectedIds.length < minMembers) {
      setError(`${event.title} needs at least ${minMembers} artist${minMembers === 1 ? '' : 's'}.`)
      return
    }
    if (selectedIds.length > maxMembers) {
      setError(`${event.title} allows at most ${maxMembers} artist${maxMembers === 1 ? '' : 's'}.`)
      return
    }
    setSaving(true)
    const saved = await onSave({
      eventId,
      participantIds: selectedIds,
      captainId: selectedIds.includes(captainId) ? captainId : selectedIds[0],
      teamName: isGroup ? teamName.trim() : '',
      participants: selectedStudents.map((p) => ({ id: p.id, fullName: p.fullName, chestNumber: p.chestNumber })),
    })
    setSaving(false)
    if (!saved.ok) {
      setError(saved.error ?? 'The change could not be saved.')
      return
    }
  }

  const inputClass = cn(
    'w-full rounded-xl border px-3 py-2 text-sm',
    light ? 'border-[#231F20]/15 bg-white' : 'border-white/15 bg-white/[0.03]',
  )

  return (
    <Modal
      open={open}
      onClose={saving ? () => undefined : onCancel}
      title="Edit entry"
      subtitle={`${registration.participantIds.length} artist${registration.participantIds.length === 1 ? '' : 's'} on this entry`}
      light={light}
      maxWidth="max-w-xl"
      sheetOnMobile
      footer={
        <div className="space-y-2">
          {error && (
            <p className="flex items-start gap-1.5 rounded-xl border border-[#EF4E26]/40 bg-[#EF4E26]/10 px-3 py-2 text-[11px] font-semibold text-[#C13C1B]">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{error}</span>
            </p>
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onCancel}
              disabled={saving}
              className={cn(
                'w-full rounded-xl border px-4 py-2.5 text-xs font-bold cursor-pointer disabled:opacity-50 sm:w-auto',
                light ? 'border-[#231F20]/15 hover:bg-[#231F20]/5' : 'border-white/15 hover:bg-white/5',
              )}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || selectedIds.length === 0}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#389AC4] px-4 py-2.5 text-xs font-extrabold text-[#231F20] cursor-pointer hover:brightness-105 disabled:opacity-50 sm:w-auto"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
              {saving ? 'Saving…' : 'Save changes'}
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {allowEventChange ? (
          <label className="block space-y-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-wide opacity-55">Event</span>
            <select value={eventId} onChange={(e) => changeEvent(e.target.value)} className={inputClass}>
              {events.map((ev) => (
                <option key={ev.id} value={ev.id} className="text-[#231F20]">
                  {ev.code} — {ev.title}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <p className="text-[11px] opacity-70">
            {event ? `${event.code} — ${event.title}` : 'Event removed'}. To enter a different event, delete this
            entry and add it again.
          </p>
        )}

        {isGroup && (
          <label className="block space-y-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-wide opacity-55">Team name</span>
            <input
              type="text"
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
              placeholder="Optional"
              className={inputClass}
            />
          </label>
        )}

        <div className="space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-wide opacity-55">Artists</span>
            <span className="text-[11px] opacity-70">
              {selectedIds.length} of {minMembers === maxMembers ? maxMembers : `${minMembers}–${maxMembers}`} chosen
            </span>
          </div>
          {roster.length === 0 ? (
            <p className="rounded-xl border border-current/15 px-3 py-2.5 text-xs opacity-70">
              This college has no students on its roster yet. Add them in the Students tab first.
            </p>
          ) : (
            <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
              {roster.map((student) => {
                const chosen = selectedIds.includes(student.id)
                const reason = chosen ? null : blockedReasonOf(student)
                return (
                  <div
                    key={student.id}
                    className={cn(
                      'flex items-center gap-2 rounded-xl border px-2.5 py-2',
                      chosen
                        ? light
                          ? 'border-[#389AC4] bg-[#389AC4]/10'
                          : 'border-[#389AC4]/60 bg-[#389AC4]/10'
                        : light
                          ? 'border-[#231F20]/10'
                          : 'border-white/10',
                      reason && 'opacity-55',
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => toggle(student)}
                      aria-pressed={chosen}
                      aria-label={`${chosen ? 'Remove' : 'Add'} ${student.fullName}`}
                      className={cn(
                        'grid h-5 w-5 shrink-0 place-items-center rounded-md border cursor-pointer',
                        chosen ? 'border-[#389AC4] bg-[#389AC4] text-[#231F20]' : 'border-current/30',
                      )}
                    >
                      {chosen ? <Check className="h-3.5 w-3.5" /> : null}
                    </button>
                    <StudentAvatar name={student.fullName} photoUrl={student.photoUrl} className="h-6 w-6" textClassName="text-[9px]" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold">{student.fullName}</p>
                      <p className="truncate text-[10px] opacity-65">
                        {student.chestNumber ? `Chest ${student.chestNumber} • ` : ''}
                        {studentCategoryLabel(student.ageCategory)}
                        {reason ? ` • ${reason}` : ''}
                      </p>
                    </div>
                    {chosen && (
                      <button
                        type="button"
                        onClick={() => setCaptainId(student.id)}
                        aria-pressed={captainId === student.id}
                        className={cn(
                          'inline-flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-bold cursor-pointer',
                          captainId === student.id
                            ? 'border-[#F5A21F] bg-[#F5A21F]/15 text-[#2B388E]'
                            : 'border-current/25 opacity-70 hover:opacity-100',
                        )}
                      >
                        <UserRound className="h-3 w-3" />
                        {captainId === student.id ? 'Captain' : 'Make captain'}
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <p className="text-[11px] opacity-60">
          The code letter follows the captain, so it changes when the captain does.
        </p>
      </div>
    </Modal>
  )
}
