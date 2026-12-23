import React from 'react'
import { useOutletContext } from 'react-router-dom'
import { Award, Calendar, QrCode, UserCheck } from 'lucide-react'
import { useFestStore } from '@/store/useFestStore'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { cn } from '@/utils/cn'

export const ParticipantDashboardPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const participants = useFestStore((s) => s.participants)
  const colleges = useFestStore((s) => s.colleges)
  const lockedParticipantId = useFestStore((s) => s.lockedParticipantId)
  const registrations = useFestStore((s) => s.registrations)
  const events = useFestStore((s) => s.events)
  const person =
    participants.find((each) => each.id === lockedParticipantId) ?? participants[0]
  const college = person ? colleges.find((c) => c.id === person.collegeId) : undefined
  const myRegistrations = person
    ? registrations.filter((entry) => entry.participantIds.includes(person.id))
    : []
  const myEvents = myRegistrations
    .map((entry) => events.find((each) => each.id === entry.eventId))
    .filter((each): each is NonNullable<typeof each> => Boolean(each))

  if (!person) {
    return (
      <div className="max-w-2xl rounded-3xl border border-white/10 bg-[#17161B]/90 p-8 text-center space-y-3">
        <QrCode className="w-10 h-10 mx-auto text-[#2B388E]" />
        <h1 className="font-heading text-2xl font-extrabold text-white">Candidate Portal</h1>
        <p className="text-xs text-[#4A4A52]">
          No participant profile loaded yet. Add participants via the Team Leader or Admin portal to view chest numbers and digital passes.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <p className={cn('text-xs font-medium', light ? 'text-[#6B6A73]' : 'text-[#5C5B63]')}>
          THANAFUS 7.0 • Candidate Portal
        </p>
        <h1 className="font-heading text-2xl font-semibold tracking-tight mt-0.5">Welcome, {person.fullName}</h1>
      </div>

      <div className={cn('rounded-3xl p-6 flex flex-wrap items-center justify-between gap-6', light ? 'tf-card-light' : 'tf-card-dark')}>
        <div className="space-y-2">
          <StatusBadge label={`Chest ${person.chestNumber}`} variant="terracotta" />
          <h2 className="font-heading text-2xl font-semibold">{person.fullName}</h2>
          <p className={cn('text-xs', light ? 'text-[#6B6A73]' : 'text-[#5C5B63]')}>{college?.name} • {person.course}</p>
          <p className="text-xs text-[#2B388E] flex items-center gap-1.5 pt-1 font-medium">
            <UserCheck className="w-4 h-4" /> Identity Verified • {person.checkedIn ? 'Checked In' : 'Pending Check-In'}
          </p>
        </div>
        <div className={cn('rounded-2xl p-4 text-center space-y-1 border', light ? 'bg-[#F2F4F9] border-[#DCDEE7] text-[#231F20]' : 'bg-white text-[#231F20] border-white/10')}>
          <QrCode className="w-16 h-16 mx-auto" />
          <p className="font-mono text-xs font-bold">{person.chestNumber}</p>
        </div>
      </div>

      <div className={cn('rounded-3xl p-6 space-y-3', light ? 'tf-card-light' : 'tf-card-dark')}>
        <p className={cn('text-xs font-semibold uppercase tracking-wider', light ? 'text-[#6B6A73]' : 'text-[#5C5B63]')}>My Entries</p>
        {myEvents.length === 0 ? (
          <p className={cn('text-xs', light ? 'text-[#6B6A73]' : 'text-[#5C5B63]')}>
            No entries yet. Your college leader adds you to an item; it appears here once it is entered.
          </p>
        ) : (
          <ul className="space-y-2">
            {myEvents.map((ev) => (
              <li
                key={ev.id}
                className={cn(
                  'rounded-xl border px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2',
                  light ? 'border-[#DCDEE7] bg-[#F2F4F9]' : 'border-white/[0.06] bg-white/[0.02]'
                )}
              >
                <span>
                  <span className="font-mono font-semibold text-[#2B388E] mr-2">{ev.code}</span>
                  <span className="font-medium">{ev.title}</span>
                </span>
                <span className={cn('text-[11px] tabular-nums', light ? 'text-[#6B6A73]' : 'text-[#5C5B63]')}>
                  Day {ev.day} · {ev.timeSlot}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

export const ParticipantSchedulePage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const events = useFestStore((s) => s.events)
  const participants = useFestStore((s) => s.participants)
  const registrations = useFestStore((s) => s.registrations)
  const lockedParticipantId = useFestStore((s) => s.lockedParticipantId)
  const me = participants.find((each) => each.id === lockedParticipantId)
  const mine = me
    ? new Set(
        registrations
          .filter((entry) => entry.participantIds.includes(me.id))
          .map((entry) => entry.eventId),
      )
    : new Set<string>()
  const shown = me ? events.filter((ev) => mine.has(ev.id)) : events.slice(0, 6)
  return (
    <div className="space-y-5">
      <h1 className="font-heading text-2xl font-extrabold flex items-center gap-2">
        <Calendar className="w-5 h-5 text-[#2B388E]" /> Schedule &amp; Results
      </h1>
      <div className="space-y-3">
        {shown.length === 0 && (
          <p className="text-xs opacity-70">No items entered yet, so there is nothing scheduled for you.</p>
        )}
        {shown.map((ev) => (
          <div key={ev.id} className={cn('rounded-2xl border p-4 flex justify-between items-center', light ? 'bg-white border-[#DCDEE7]' : 'bg-[#17161B]/90 border-white/10')}>
            <div>
              <p className="font-semibold text-sm">{ev.code} — {ev.title}</p>
              <p className="text-xs opacity-70">Day {ev.day} • {ev.timeSlot}</p>
            </div>
            <StatusBadge label={ev.resultsPublished ? 'Results Published' : ev.status} variant={ev.resultsPublished ? 'green' : 'gold'} />
          </div>
        ))}
      </div>
    </div>
  )
}

export const ParticipantCertificatesPage: React.FC = () => {
  const certificates = useFestStore((s) => s.certificates)
  const showToast = useFestStore((s) => s.showToast)
  return (
    <div className="space-y-5">
      <h1 className="font-heading text-2xl font-extrabold flex items-center gap-2">
        <Award className="w-5 h-5 text-[#2B388E]" /> My Digital Certificates
      </h1>
      {certificates.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#17161B]/90 p-6 text-xs text-[#4A4A52]">
          No certificates issued yet. Certificates will appear here once event results are published.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {certificates.map((c) => (
            <div key={c.id} className="rounded-2xl border border-white/10 bg-[#17161B]/90 text-white p-5 space-y-2">
              <span className="font-mono text-xs text-[#2B388E]">{c.verificationCode}</span>
              <h3 className="font-heading font-bold text-lg">{c.eventTitle}</h3>
              <p className="text-xs text-[#5C5B63]">{c.positionOrRole} • Issued {c.issuedDate}</p>
              <button
                type="button"
                onClick={() => showToast(`Certificate ${c.verificationCode} ready`)}
                className="mt-2 rounded-xl bg-[#2B388E] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Download Certificate
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
