import React, { useMemo, useState } from 'react'
import { AlertTriangle, Upload, UserPlus } from 'lucide-react'
import { useFestStore } from '@/store/useFestStore'
import { clearRosterBackup, peopleMissingFromRoster, readRosterBackup } from '@/utils/rosterRescue'
import { cn } from '@/utils/cn'
import type { Participant } from '@/types'

/**
 * A college that built its roster before the roster could be uploaded still holds it
 * in this browser, and its entries already name those students. Two doors back:
 * upload the saved copy, or type the names once for the people the entries name.
 */
export const RosterRescue: React.FC<{ light?: boolean }> = ({ light }) => {
  const currentCollegeId = useFestStore((s) => s.currentCollegeId)
  const participants = useFestStore((s) => s.participants)
  const registrations = useFestStore((s) => s.registrations)
  const adoptRoster = useFestStore((s) => s.adoptRoster)
  const showToast = useFestStore((s) => s.showToast)

  const roster = useMemo(
    () => participants.filter((p) => p.collegeId === currentCollegeId),
    [participants, currentCollegeId],
  )
  const unknown = useMemo(
    () => peopleMissingFromRoster(registrations, roster, currentCollegeId),
    [registrations, roster, currentCollegeId],
  )
  const backup = useMemo(() => {
    const onRoster = new Set(roster.map((p) => p.id))
    return readRosterBackup(currentCollegeId).filter((p) => !onRoster.has(p.id))
  }, [currentCollegeId, roster])

  const [names, setNames] = useState<Record<string, string>>({})

  if (backup.length === 0 && unknown.length === 0) return null

  const card = cn(
    'rounded-2xl border p-4 space-y-3',
    light ? 'border-[#B45309]/40 bg-[#FEF3C7]' : 'border-[#F4A629]/40 bg-[#F4A629]/[0.07]',
  )

  const uploadBackup = () => {
    const added = adoptRoster(backup)
    clearRosterBackup(currentCollegeId)
    showToast(
      added > 0
        ? `${added} student${added === 1 ? '' : 's'} uploaded to the shared database`
        : 'Those students are already on the shared roster',
    )
  }

  const saveNames = () => {
    const rows: Participant[] = unknown
      .filter((person) => (names[person.id] ?? '').trim().length > 0)
      .map((person) => {
        const fullName = (names[person.id] ?? '').trim()
        const parts = fullName.split(/\s+/)
        return {
          id: person.id,
          fullName,
          chestNumber: person.codeLetter,
          gender: 'Other' as const,
          dob: '',
          phone: '',
          email: '',
          collegeId: currentCollegeId,
          course: '',
          academicYear: '',
          ageCategory: 'junior' as const,
          verified: false,
          idCardUploaded: false,
          bonafideUploaded: false,
          checkedIn: false,
          avatarSeed: `${parts[0]?.[0] ?? 'T'}${parts[1]?.[0] ?? 'H'}`.toUpperCase(),
          individualPoints: 0,
        }
      })
    if (rows.length === 0) {
      showToast('Type at least one name first')
      return
    }
    const added = adoptRoster(rows)
    setNames({})
    showToast(
      added > 0
        ? `${added} name${added === 1 ? '' : 's'} saved — every entry now shows ${added === 1 ? 'that student' : 'them'}`
        : 'Those names are already saved',
    )
  }

  return (
    <div className={card}>
      <div className="flex items-start gap-2">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F4A629]" />
        <div className="space-y-1 text-xs">
          <p className="font-bold">
            {backup.length > 0
              ? `This browser still has ${backup.length} student${backup.length === 1 ? '' : 's'} saved from before the sign-in.`
              : `${unknown.length} entr${unknown.length === 1 ? 'y was' : 'ies were'} made with students this browser no longer has.`}
          </p>
          <p className={light ? 'text-[#7C2D12]' : 'text-slate-300'}>
            {backup.length > 0
              ? 'Upload them to the shared database and every entry that names them shows the name.'
              : 'Type each name once and it will appear on every entry that person is on.'}
          </p>
        </div>
      </div>

      {backup.length > 0 && (
        <button
          type="button"
          onClick={uploadBackup}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#F4A629] px-3.5 py-2 text-xs font-extrabold text-[#0D0D0D] cursor-pointer hover:brightness-105"
        >
          <Upload className="h-3.5 w-3.5" /> Upload this roster to the shared database
        </button>
      )}

      {unknown.length > 0 && (
        <div className="space-y-2">
          {unknown.map((person, index) => (
            <div key={person.id} className="flex items-center gap-2">
              <span className="w-16 shrink-0 text-[11px] font-bold text-[#F4A629]">
                Student {index + 1}
              </span>
              <span className="w-12 shrink-0 font-mono text-[10px] text-[#F4A629]/70">
                {person.codeLetter}
              </span>
              <input
                value={names[person.id] ?? ''}
                onChange={(e) => setNames((prev) => ({ ...prev, [person.id]: e.target.value }))}
                placeholder="Student's full name"
                aria-label={`Name for student ${index + 1}`}
                className={cn(
                  'w-full rounded-xl border px-3 py-2 text-xs',
                  light ? 'border-[#0D0D0D]/15 bg-white' : 'border-white/15 bg-white/[0.04] text-white',
                )}
              />
            </div>
          ))}
          <button
            type="button"
            onClick={saveNames}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#F4A629]/50 px-3.5 py-2 text-xs font-bold text-[#F4A629] cursor-pointer hover:bg-[#F4A629]/10"
          >
            <UserPlus className="h-3.5 w-3.5" /> Save these names
          </button>
        </div>
      )}
    </div>
  )
}
