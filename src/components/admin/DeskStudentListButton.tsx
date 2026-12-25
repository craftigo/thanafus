import React, { useMemo, useState } from 'react'
import { FileDown, Loader2 } from 'lucide-react'
import { useFestStore } from '@/store/useFestStore'
import { cn } from '@/utils/cn'
import { collegeGateway } from '@/utils/gateways'
import { buildDeskGroups } from '@/utils/deskExport'
import { buildDeskStudentsPdf, deskStudentListFileName, downloadDeskStudentsPdf } from '@/utils/deskStudentsPdf'

/**
 * The registration desk's student list, as one button.
 *
 * Both screens that need it - the admin's Registrations screen and the college
 * leader's Students tab - render this, so there is one code path behind both. A leader
 * passes the roster they are looking at; the admin passes nothing and gets every
 * student. The page it produces has a blank box beside each student for the desk to
 * tick by hand.
 */
export const DeskStudentListButton: React.FC<{
  /** Narrow the list, e.g. to one college's roster. Omit for every student. */
  participantIds?: string[]
  /** Print only this gateway's colleges. Omit for every gateway. */
  gateway?: string
  scope: string
  label?: string
  className?: string
  light?: boolean
}> = ({ participantIds, gateway, scope, label = 'Student list PDF', className, light = false }) => {
  const participants = useFestStore((s) => s.participants)
  const registrations = useFestStore((s) => s.registrations)
  const events = useFestStore((s) => s.events)
  const colleges = useFestStore((s) => s.colleges)
  const showToast = useFestStore((s) => s.showToast)
  const [busy, setBusy] = useState(false)

  const groups = useMemo(() => {
    const inGateway = (collegeId: string) => {
      if (!gateway) return true
      const college = colleges.find((one) => one.id === collegeId)
      return Boolean(college) && collegeGateway(college) === gateway
    }
    const scoped = participants
      .filter((person) => inGateway(person.collegeId))
      .filter((person) => (participantIds ? participantIds.includes(person.id) : true))
    const scopedIds = new Set(scoped.map((person) => person.id))
    const scopedRegistrations = participantIds
      ? registrations.filter((registration) =>
          registration.participantIds.some((id) => scopedIds.has(id)),
        )
      : registrations
    return buildDeskGroups(scoped, scopedRegistrations, events, colleges)
  }, [participants, registrations, events, colleges, participantIds, gateway])
  const students = groups.reduce((total, group) => total + group.students.length, 0)

  const download = async () => {
    if (busy || students === 0) return
    setBusy(true)
    try {
      const blob = await buildDeskStudentsPdf({ colleges: groups, generatedAt: new Date(), scope })
      downloadDeskStudentsPdf(blob, deskStudentListFileName())
      showToast(`Student list ready - ${students} ${students === 1 ? 'student' : 'students'} in ${groups.length} ${groups.length === 1 ? 'college' : 'colleges'}`)
    } catch {
      showToast('The student list could not be built. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <button
      type="button"
      onClick={() => void download()}
      disabled={busy || students === 0}
      title={
        students === 0
          ? 'No students to list yet'
          : `A4 list, one college per page, with a box to tick each of the ${students} students off`
      }
      className={cn(
        'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-50',
        light
          ? 'bg-[#0D0D0D] text-[#F4A629] hover:brightness-110'
          : 'bg-[#F4A629] text-[#0D0D0D] hover:brightness-105',
        className,
      )}
    >
      {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileDown className="h-3.5 w-3.5" />}
      {busy ? 'Preparing...' : label}
    </button>
  )
}
