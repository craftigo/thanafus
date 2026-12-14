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
  const person = participants[0]
  const college = colleges.find((c) => c.id === person.collegeId)

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <p className="text-xs uppercase tracking-[0.22em] text-[#D9FF3F]">Participant / Public Portal (Demo)</p>
        <h1 className="font-heading text-2xl sm:text-3xl font-bold mt-1">Welcome, {person.fullName}</h1>
      </div>

      <div className={cn('rounded-3xl border p-6 flex flex-wrap items-center justify-between gap-6', light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#161616] border-[#D9FF3F]/25')}>
        <div className="space-y-2">
          <StatusBadge label={`Chest ${person.chestNumber}`} variant="gold" />
          <h2 className="font-heading text-2xl font-bold">{person.fullName}</h2>
          <p className="text-xs opacity-75">{college?.name} • {person.course}</p>
          <p className="text-xs text-[#D9FF3F] flex items-center gap-1.5 pt-1">
            <UserCheck className="w-4 h-4" /> Identity Verified • {person.checkedIn ? 'Checked In' : 'Pending Check-In'}
          </p>
        </div>
        <div className="rounded-2xl bg-white text-[#0D0D0D] p-4 text-center space-y-1">
          <QrCode className="w-16 h-16 mx-auto" />
          <p className="font-mono text-xs font-bold">{person.chestNumber}</p>
        </div>
      </div>
    </div>
  )
}

export const ParticipantSchedulePage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const events = useFestStore((s) => s.events)
  return (
    <div className="space-y-5">
      <h1 className="font-heading text-2xl font-bold flex items-center gap-2"><Calendar className="w-5 h-5 text-[#D9FF3F]" /> My Schedule &amp; Results</h1>
      <div className="space-y-3">
        {events.slice(0, 4).map((ev) => (
          <div key={ev.id} className={cn('rounded-2xl border p-4 flex justify-between items-center', light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#161616] border-[#D9FF3F]/18')}>
            <div>
              <p className="font-semibold text-sm">{ev.title}</p>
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
      <h1 className="font-heading text-2xl font-bold flex items-center gap-2"><Award className="w-5 h-5 text-[#D9FF3F]" /> My Digital Certificates</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {certificates.slice(0, 2).map((c) => (
          <div key={c.id} className="rounded-2xl border border-[#D9FF3F]/25 bg-[#161616] text-[#F5F2EA] p-5 space-y-2">
            <span className="font-mono text-xs text-[#D9FF3F]">{c.verificationCode}</span>
            <h3 className="font-heading font-bold text-lg">{c.eventTitle}</h3>
            <p className="text-xs text-[#8E8E86]">{c.positionOrRole} • Issued {c.issuedDate}</p>
            <button type="button" onClick={() => showToast(`Simulated PDF preview for ${c.verificationCode}`)} className="mt-2 rounded-xl bg-[#D9FF3F] text-[#0D0D0D] px-4 py-2 text-xs font-semibold cursor-pointer">
              Preview Certificate (Demo)
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
