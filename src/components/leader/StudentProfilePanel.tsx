import React, { useState } from 'react'
import { ArrowLeft, Lock, Pencil, Trash2 } from 'lucide-react'
import { useFestStore } from '@/store/useFestStore'
import { EditEntryModal } from '@/components/leader/EditEntryModal'
import { ConfirmDelete } from '@/components/ui/ConfirmDelete'
import { cn } from '@/utils/cn'
import { collegeGateway, gatewayRegistrationOpen, gatewayShort } from '@/utils/gateways'
import { codeLabel } from '@/utils/participantCodes'
import type { AgeCategory } from '@/types'

/** Initials for a student with no photo: the same fallback the roster cards use. */
export const studentInitials = (name: string): string => {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

/** The category a student is shown under. The fest only runs Senior and Junior. */
export const studentCategoryLabel = (category?: AgeCategory): string =>
  category === 'senior'
    ? 'Senior'
    : category === 'junior'
      ? 'Junior'
      : category === 'kids'
        ? 'Kids'
        : category === 'sub_junior'
          ? 'Sub Junior'
          : 'General'

/** A student's photo, or their initials when the record carries none. */
export const StudentAvatar: React.FC<{
  name: string
  photoUrl?: string
  className?: string
  textClassName?: string
}> = ({ name, photoUrl, className = 'h-6 w-6', textClassName = 'text-[9px]' }) =>
  photoUrl ? (
    <img
      src={photoUrl}
      alt={name}
      className={cn(className, 'shrink-0 rounded-full object-cover ring-1 ring-current/15')}
    />
  ) : (
    <span
      className={cn(
        className,
        textClassName,
        'grid shrink-0 place-items-center rounded-full bg-[#F4A629]/15 font-bold text-[#F4A629]',
      )}
      aria-hidden="true"
    >
      {studentInitials(name)}
    </span>
  )

export const rankLabel = (position?: 1 | 2 | 3): string =>
  position === 1 ? '1st' : position === 2 ? '2nd' : position === 3 ? '3rd' : ''

type StudentProfilePanelProps = {
  studentId: string
  light: boolean
  onBack: () => void
  /** Where the back button returns to, e.g. "Students" or "Entries". */
  backLabel?: string
}

/**
 * One student's own page for the college leader: who they are and every program
 * they are entered in, with the entry's status and its score where one exists.
 * It only reads the store, so nothing here writes to the database.
 */
export const StudentProfilePanel: React.FC<StudentProfilePanelProps> = ({
  studentId,
  light,
  onBack,
  backLabel = 'Students',
}) => {
  const participants = useFestStore((s) => s.participants)
  const registrations = useFestStore((s) => s.registrations)
  const events = useFestStore((s) => s.events)
  const scores = useFestStore((s) => s.scores)
  const colleges = useFestStore((s) => s.colleges)
  const registrationOpen = useFestStore((s) => s.registrationOpen)
  const registrationGateways = useFestStore((s) => s.registrationGateways)
  const authenticatedRole = useFestStore((s) => s.authenticatedRole)
  const currentCollegeId = useFestStore((s) => s.currentCollegeId)
  const participationLimits = useFestStore((s) => s.participationLimits)
  const leaderUpdateEntry = useFestStore((s) => s.leaderUpdateEntry)
  const leaderDeleteEntry = useFestStore((s) => s.leaderDeleteEntry)
  const updateRegistration = useFestStore((s) => s.updateRegistration)
  const deleteRegistration = useFestStore((s) => s.deleteRegistration)
  const showToast = useFestStore((s) => s.showToast)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  const softCard = cn(
    'rounded-2xl border',
    light ? 'bg-[#F7F6F1] border-[#0D0D0D]/10' : 'bg-[#131216] border-white/[0.08]',
  )
  const innerCard = cn(
    'rounded-xl border p-2.5',
    light ? 'border-[#0D0D0D]/10 bg-white' : 'border-white/10 bg-white/[0.03]',
  )

  const backButton = (
    <button
      type="button"
      onClick={onBack}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition cursor-pointer',
        light ? 'border-[#0D0D0D]/15 hover:bg-[#0D0D0D]/5' : 'border-white/15 hover:bg-white/5',
      )}
    >
      <ArrowLeft className="h-3.5 w-3.5" /> {backLabel}
    </button>
  )

  const student = participants.find((p) => p.id === studentId)
  if (!student) {
    return (
      <div className="space-y-3">
        {backButton}
        <p className={cn(softCard, 'p-4 text-sm opacity-70')}>
          This student is no longer on the college roster.
        </p>
      </div>
    )
  }

  const college = colleges.find((c) => c.id === student.collegeId)
  const theirRegs = registrations.filter((reg) => (reg.participantIds ?? []).includes(student.id))
  // The admin can change any entry at any time. A college leader can change its own
  // entries, and only while the registration window is open; after that they lock.
  const isAdmin = authenticatedRole === 'super_admin'
  // The student's own gateway decides, not the whole fest: each gateway's registration
  // closes on its own day.
  const studentGateway = college ? collegeGateway(college) : ''
  const studentEntriesOpen =
    !studentGateway || gatewayRegistrationOpen({ registrationOpen, registrationGateways }, studentGateway)
  const canEdit = isAdmin || (authenticatedRole === 'college_leader' && studentEntriesOpen && student.collegeId === currentCollegeId)
  const editingReg = editingId ? registrations.find((r) => r.id === editingId) : undefined
  const deletingReg = deletingId ? registrations.find((r) => r.id === deletingId) : undefined
  const confirmDelete = async () => {
    if (!deletingReg) return
    setDeleteError(null)
    setDeleting(true)
    const removed = isAdmin ? null : await leaderDeleteEntry(deletingReg.id)
    if (isAdmin) deleteRegistration(deletingReg.id)
    setDeleting(false)
    if (removed && !removed.ok) {
      setDeleteError(removed.error ?? 'The entry could not be removed.')
      return
    }
    setDeletingId(null)
    showToast('Entry removed')
  }
  const scoreOf = (registrationId: string) => scores.find((sc) => sc.registrationId === registrationId)
  const scoredCount = theirRegs.filter((reg) => scoreOf(reg.id)).length
  // The roster stores the category in the course field, so only show a course
  // when it carries something the category chip does not already say.
  const course =
    student.course && student.course.trim().toLowerCase() !== studentCategoryLabel(student.ageCategory).toLowerCase()
      ? student.course
      : ''

  const programs = [...theirRegs].sort((a, b) => {
    const codeA = events.find((e) => e.id === a.eventId)?.code ?? ''
    const codeB = events.find((e) => e.id === b.eventId)?.code ?? ''
    return codeA.localeCompare(codeB)
  })

  const facts: Array<{ label: string; value: string }> = [
    { label: 'Date of birth', value: student.dob || '—' },
    { label: 'Category', value: studentCategoryLabel(student.ageCategory) },
    { label: 'Programs', value: String(theirRegs.length) },
    { label: 'Scores', value: String(scoredCount) },
    ...(course ? [{ label: 'Course', value: course }] : []),
  ]

  return (
    <div className="space-y-2.5">
      {backButton}

      <div className={cn(softCard, 'p-4')}>
        <div className="flex items-start gap-3">
          {student.photoUrl ? (
            <img
              src={student.photoUrl}
              alt={student.fullName}
              className="h-20 w-20 shrink-0 rounded-2xl border border-current/10 object-cover"
            />
          ) : (
            <div className="grid h-20 w-20 shrink-0 place-items-center rounded-2xl bg-[#F4A629]/15 font-heading text-2xl font-extrabold text-[#F4A629]">
              {studentInitials(student.fullName || student.avatarSeed || '')}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="font-heading text-lg font-extrabold leading-tight break-words">{student.fullName}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px]">
              <span className="rounded-md bg-current/10 px-1.5 py-0.5 font-mono font-bold">
                {student.chestNumber || '—'}
              </span>
              {student.codeLetter ? (
                <span className="rounded-md bg-[#6CD2F5]/15 px-1.5 py-0.5 font-mono font-bold text-[#6CD2F5]">
                  {student.codeLetter}
                </span>
              ) : (
                <span className="rounded-md border border-current/25 px-1.5 py-0.5 font-semibold opacity-55">
                  No code yet
                </span>
              )}
            </div>
            {college && (
              <p className="mt-1.5 text-[11px] leading-snug opacity-70">
                {college.name}
                {college.code ? ` · ${college.code}` : ''}
              </p>
            )}
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 text-[11px]">
          {facts.map((fact) => (
            <div key={fact.label} className={cn('rounded-xl border p-2', light ? 'border-[#0D0D0D]/10' : 'border-white/10')}>
              <p className="text-[9px] font-black uppercase tracking-[0.14em] opacity-55">{fact.label}</p>
              <p className="mt-0.5 font-semibold">{fact.value}</p>
            </div>
          ))}
        </div>
      </div>

      <div className={cn(softCard, 'space-y-1.5 p-3')}>
        <p className="text-[10px] font-black uppercase tracking-[0.18em] opacity-60">
          Programs ({theirRegs.length})
        </p>
        {programs.length === 0 ? (
          <p className="text-[11px] opacity-55">Not entered in any program yet.</p>
        ) : (
          programs.map((reg) => {
            const event = events.find((e) => e.id === reg.eventId)
            const team = (reg.participantIds ?? []).length > 1
            const score = scoreOf(reg.id)
            return (
              <div key={reg.id} className={innerCard}>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono text-[11px] font-bold text-[#F4A629]">{event?.code ?? 'PROG'}</span>
                  <span className="min-w-0 text-xs font-semibold">{event?.title ?? 'Event removed'}</span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
                  <span className="rounded-md bg-current/10 px-1.5 py-0.5 font-mono font-bold">
                    {team ? 'group' : codeLabel(reg.codeLetter)}
                  </span>
                  {team && (
                    <span className="rounded-md bg-current/10 px-1.5 py-0.5 font-mono font-bold opacity-70">
                      entry {reg.codeLetter}
                    </span>
                  )}
                  <span
                    className={cn(
                      'rounded-md px-1.5 py-0.5 font-bold',
                      reg.status === 'approved'
                        ? 'bg-emerald-500/15 text-emerald-400'
                        : reg.status === 'rejected'
                          ? 'bg-[#FF6B4A]/15 text-[#FF6B4A]'
                          : 'bg-[#F4A629]/15 text-[#F4A629]',
                    )}
                  >
                    {reg.status}
                  </span>
                  {score ? (
                    <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 font-bold text-emerald-400">
                      Score {score.totalScore}
                      {score.grade ? ` · ${score.grade}` : ''}
                      {score.position ? ` · ${rankLabel(score.position)}` : ''}
                    </span>
                  ) : (
                    <span className="rounded-md bg-current/10 px-1.5 py-0.5 font-semibold opacity-60">Not scored yet</span>
                  )}
                </div>
                <div className="mt-1.5 flex items-center justify-end gap-1.5 border-t border-current/10 pt-1.5">
                  {canEdit ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setEditingId(reg.id)}
                        aria-label={`Edit the ${event?.title ?? 'program'} entry`}
                        className={cn(
                          'inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-bold cursor-pointer',
                          light ? 'border-[#0D0D0D]/15 hover:bg-[#0D0D0D]/5' : 'border-white/15 hover:bg-white/5',
                        )}
                      >
                        <Pencil className="h-3 w-3" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteError(null)
                          setDeletingId(reg.id)
                        }}
                        aria-label={`Delete the ${event?.title ?? 'program'} entry`}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E45231]/40 bg-[#E45231]/10 px-2 py-1 text-[10px] font-bold text-[#E45231] cursor-pointer hover:bg-[#E45231]/20"
                      >
                        <Trash2 className="h-3 w-3" /> Delete
                      </button>
                    </>
                  ) : authenticatedRole === 'college_leader' && !studentEntriesOpen ? (
                    <span
                      title={studentGateway ? `Registration is closed for ${gatewayShort(studentGateway)}` : 'Registration is closed'}
                      className="inline-flex items-center gap-1 rounded-lg border border-current/20 px-2 py-0.5 text-[10px] font-semibold opacity-65"
                    >
                      <Lock className="h-3 w-3" /> Locked{studentGateway ? ` · ${gatewayShort(studentGateway)} closed` : ''}
                    </span>
                  ) : null}
                </div>
              </div>
            )
          })
        )}
      </div>

      {editingReg && (
        <EditEntryModal
          open
          light={light}
          registration={editingReg}
          roster={participants.filter((p) => p.collegeId === editingReg.collegeId)}
          registrations={registrations}
          events={events}
          limits={participationLimits}
          onCancel={() => setEditingId(null)}
          onSave={async (patch) => {
            if (isAdmin) {
              const captain = participants.find((p) => p.id === patch.captainId)
              updateRegistration(editingReg.id, {
                eventId: patch.eventId ?? editingReg.eventId,
                participantIds: patch.participantIds,
                captainId: patch.captainId,
                teamName: patch.teamName || undefined,
                ...(captain?.codeLetter ? { codeLetter: captain.codeLetter.trim().toUpperCase() } : {}),
              })
              setEditingId(null)
              showToast('Entry updated')
              return { ok: true }
            }
            const saved = await leaderUpdateEntry(editingReg.id, patch)
            if (saved.ok) {
              setEditingId(null)
              showToast('Entry updated')
            }
            return saved
          }}
        />
      )}

      <ConfirmDelete
        open={Boolean(deletingReg)}
        light={light}
        title="Delete this entry?"
        what={
          deletingReg
            ? `${events.find((e) => e.id === deletingReg.eventId)?.title ?? 'Entry'} — ${
                deletingReg.participantIds.length
              } artist${deletingReg.participantIds.length === 1 ? '' : 's'}`
            : 'Entry'
        }
        detail={
          deleteError ?? 'Only this entry goes. The student stays on the roster and every other entry is untouched.'
        }
        confirmLabel={deleting ? 'Deleting…' : 'Delete entry'}
        onCancel={() => {
          setDeletingId(null)
          setDeleteError(null)
        }}
        onConfirm={confirmDelete}
      />
    </div>
  )
}
