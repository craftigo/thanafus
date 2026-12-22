import React from 'react'
import { ArrowLeft } from 'lucide-react'
import { useFestStore } from '@/store/useFestStore'
import { cn } from '@/utils/cn'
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
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
