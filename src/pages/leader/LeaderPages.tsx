import React, { useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { CheckCircle2, Download, Plus, Trash2, Trophy, Upload, Users } from 'lucide-react'
import { useFestStore } from '@/store/useFestStore'
import { downloadCsvFile } from '@/utils/export'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { Modal } from '@/components/ui/Modal'
import { cn } from '@/utils/cn'

export const LeaderDashboardPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const colleges = useFestStore((s) => s.colleges)
  const currentCollegeId = useFestStore((s) => s.currentCollegeId)
  const setCurrentCollege = useFestStore((s) => s.setCurrentCollege)
  const participants = useFestStore((s) => s.participants)
  const registrations = useFestStore((s) => s.registrations)

  const college = colleges.find((c) => c.id === currentCollegeId) ?? colleges[0]
  const myParticipants = participants.filter((p) => p.collegeId === college.id)
  const myRegs = registrations.filter((r) => r.collegeId === college.id)

  const card = cn('rounded-2xl border p-5', light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#161616] border-[#D9FF3F]/18')

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.22em] text-[#D9FF3F]">College Leader Panel</p>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold mt-1">{college.name}</h1>
        </div>
        <select
          value={college.id}
          onChange={(e) => setCurrentCollege(e.target.value)}
          aria-label="Switch demo college"
          className="rounded-xl border border-current/20 bg-transparent px-3 py-2 text-xs"
        >
          {colleges.slice(0, 12).map((c) => (
            <option key={c.id} value={c.id} className="text-black">{c.shortName} ({c.code})</option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className={card}>
          <p className="text-xs opacity-70">Current Rank</p>
          <p className="font-display text-3xl font-bold text-[#D9FF3F] mt-2">#{college.rank}</p>
        </div>
        <div className={card}>
          <p className="text-xs opacity-70">Total Points</p>
          <p className="font-display text-3xl font-bold mt-2">{college.totalPoints}</p>
        </div>
        <div className={card}>
          <p className="text-xs opacity-70 flex items-center gap-1"><Users className="w-3.5 h-3.5 text-[#D9FF3F]" /> Participants</p>
          <p className="font-display text-3xl font-bold mt-2">{myParticipants.length}</p>
        </div>
        <div className={card}>
          <p className="text-xs opacity-70 flex items-center gap-1"><Trophy className="w-3.5 h-3.5 text-[#D9FF3F]" /> Event Entries</p>
          <p className="font-display text-3xl font-bold mt-2">{myRegs.length} / {college.entryLimit}</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <Link to="/leader/participants" className="rounded-xl bg-[#D9FF3F] text-[#0D0D0D] px-5 py-2.5 text-xs font-semibold">
          Manage Participants
        </Link>
        <Link to="/leader/register" className="rounded-xl border border-current/20 px-5 py-2.5 text-xs font-semibold">
          Register for Event →
        </Link>
      </div>
    </div>
  )
}

export const LeaderParticipantsPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const currentCollegeId = useFestStore((s) => s.currentCollegeId)
  const participants = useFestStore((s) => s.participants)
  const addParticipant = useFestStore((s) => s.addParticipant)
  const deleteParticipant = useFestStore((s) => s.deleteParticipant)
  const showToast = useFestStore((s) => s.showToast)

  const [openAdd, setOpenAdd] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [csvPreview, setCsvPreview] = useState<string[]>([])
  const [fullName, setFullName] = useState('')
  const [course, setCourse] = useState('B.A. Literature')
  const [gender, setGender] = useState<'Male' | 'Female'>('Female')
  const [email, setEmail] = useState('')
  const updateParticipant = useFestStore((s) => s.updateParticipant)

  const myRoster = participants.filter((p) => p.collegeId === currentCollegeId)

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault()
    if (!fullName.trim()) return
    if (editingId) {
      updateParticipant(editingId, { fullName, gender, course, email: email || 'student@demo.thanafus.edu' })
      setEditingId(null)
    } else {
      addParticipant({
        fullName,
        gender,
        dob: '2004-06-15',
        phone: '+91 98000 55500',
        email: email || 'student@demo.thanafus.edu',
        collegeId: currentCollegeId,
        course,
        academicYear: '2nd Year',
        ageCategory: 'senior',
        verified: true,
        idCardUploaded: true,
        bonafideUploaded: true,
        checkedIn: false,
      })
    }
    setFullName('')
    setEmail('')
    setOpenAdd(false)
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold">College Participants Roster</h1>
          <p className="text-xs opacity-70 mt-1">Adding a participant immediately updates global festival statistics.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="inline-flex items-center gap-1.5 rounded-xl border border-current/20 px-3.5 py-2 text-xs cursor-pointer">
            <Upload className="w-3.5 h-3.5" /> Bulk CSV Upload
            <input
              type="file"
              accept=".csv,.txt"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (!file) return
                setCsvPreview([`${file.name} (Simulated 3-row preview ready)`, 'Row 1: Sample Artist A — Senior', 'Row 2: Sample Artist B — Junior'])
                showToast(`Loaded local CSV preview: ${file.name}`)
              }}
            />
          </label>
          <button
            type="button"
            onClick={() => {
              downloadCsvFile('thanafus-bulk-template.csv', ['Full Name', 'Gender', 'Course', 'Email'], [['Demo Student', 'Female', 'B.A. Arts', 'demo@thanafus.edu']])
              showToast('Downloaded sample CSV template')
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-current/20 px-3.5 py-2 text-xs cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> CSV Template
          </button>
          <button
            type="button"
            onClick={() => { setEditingId(null); setFullName(''); setEmail(''); setOpenAdd(true) }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#D9FF3F] text-[#0D0D0D] px-4 py-2 text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add Participant
          </button>
        </div>
      </div>

      {csvPreview.length > 0 && (
        <div className="rounded-xl border border-[#D9FF3F]/40 bg-[#D9FF3F]/10 p-3 text-xs space-y-1">
          {csvPreview.map((line, i) => <p key={i}>{line}</p>)}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {myRoster.map((p) => (
          <div key={p.id} className={cn('rounded-2xl border p-4 flex items-center justify-between gap-3', light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#161616] border-[#D9FF3F]/18')}>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#1F1F1D] text-[#D9FF3F] flex items-center justify-center font-display font-bold text-sm">
                {p.avatarSeed}
              </div>
              <div>
                <p className="font-semibold text-sm">{p.fullName} <span className="font-mono text-xs text-[#D9FF3F]">({p.chestNumber})</span></p>
                <p className="text-xs opacity-70">{p.course} • {p.academicYear} • {p.gender}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge label={p.verified ? 'Verified' : 'Pending'} variant={p.verified ? 'green' : 'gold'} />
              <button
                type="button"
                onClick={() => {
                  setEditingId(p.id)
                  setFullName(p.fullName)
                  setCourse(p.course)
                  setGender(p.gender === 'Male' ? 'Male' : 'Female')
                  setEmail(p.email)
                  setOpenAdd(true)
                }}
                className="rounded-lg border border-current/20 px-2 py-1 text-[11px] cursor-pointer"
              >
                Edit
              </button>
              <button type="button" onClick={() => deleteParticipant(p.id)} className="p-1.5 text-rose-400 hover:bg-rose-500/10 rounded-lg cursor-pointer" aria-label="Delete participant">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      <Modal open={openAdd} onClose={() => setOpenAdd(false)} title="Add Fictional Participant" light={light}>
        <form onSubmit={handleAdd} className="space-y-4">
          <input type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Full Name" className="w-full rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm" />
          <div className="grid grid-cols-2 gap-3">
            <select value={gender} onChange={(e) => setGender(e.target.value as 'Male' | 'Female')} className="rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm">
              <option value="Female" className="text-black">Female</option>
              <option value="Male" className="text-black">Male</option>
            </select>
            <input type="text" value={course} onChange={(e) => setCourse(e.target.value)} placeholder="Course" className="rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm" />
          </div>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email (fictional)" className="w-full rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm" />
          <button type="submit" className="w-full rounded-xl bg-[#D9FF3F] text-[#0D0D0D] py-2.5 text-xs font-semibold cursor-pointer">
            Save Participant
          </button>
        </form>
      </Modal>
    </div>
  )
}

export const LeaderRegisterEventPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const events = useFestStore((s) => s.events)
  const participants = useFestStore((s) => s.participants)
  const currentCollegeId = useFestStore((s) => s.currentCollegeId)
  const submitRegistration = useFestStore((s) => s.submitRegistration)

  const [step, setStep] = useState(1)
  const [eventId, setEventId] = useState(events[0]?.id ?? 'ev-1')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [teamName, setTeamName] = useState('')
  const [docName, setDocName] = useState('bonafide_demo.pdf')
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  const event = events.find((e) => e.id === eventId) ?? events[0]
  const myRoster = participants.filter((p) => p.collegeId === currentCollegeId)

  const toggleParticipant = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const handleSubmit = () => {
    setError(null)
    const res = submitRegistration({
      eventId: event.id,
      collegeId: currentCollegeId,
      participantIds: selectedIds,
      teamName: event.participationType === 'group' ? teamName || 'Campus Ensemble' : undefined,
      accompanistsCount: 0,
      uploadedFiles: [docName],
    })
    if (!res.ok) {
      setError(res.error ?? 'Validation error')
    } else {
      setSuccess(true)
      setSelectedIds([])
    }
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="font-heading text-2xl font-bold">Multi-Step Event Registration</h1>
        <p className="text-xs opacity-70 mt-1">Step {step} of 4 — Local eligibility &amp; college limit validation enabled.</p>
      </div>

      <div className={cn('rounded-2xl border p-6 space-y-5', light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#161616] border-[#D9FF3F]/18')}>
        {success ? (
          <div className="py-8 text-center space-y-3">
            <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
            <h2 className="font-heading text-xl font-bold">Registration Submitted to Admin</h2>
            <p className="text-xs opacity-75">Switch to Super Admin → Registrations to approve this entry.</p>
            <button type="button" onClick={() => { setSuccess(false); setStep(1) }} className="rounded-xl bg-[#D9FF3F] text-[#0D0D0D] px-4 py-2 text-xs font-semibold cursor-pointer">
              Register Another
            </button>
          </div>
        ) : (
          <>
            {step === 1 && (
              <div className="space-y-4">
                <label className="text-sm font-semibold block">1. Select Competition &amp; Review Rules</label>
                <select value={eventId} onChange={(e) => { setEventId(e.target.value); setSelectedIds([]) }} className="w-full rounded-xl border border-current/20 bg-transparent px-3 py-2.5 text-sm">
                  {events.map((ev) => (
                    <option key={ev.id} value={ev.id} className="text-black">{ev.code} — {ev.title} ({ev.participationType})</option>
                  ))}
                </select>
                <div className="rounded-xl bg-current/5 p-4 text-xs space-y-1.5">
                  <p><strong>Required Members:</strong> {event.minMembers} to {event.maxMembers}</p>
                  <p><strong>Max Entries / College:</strong> {event.maxEntriesPerCollege}</p>
                  <p><strong>Rules:</strong> {event.rules.join(' ')}</p>
                </div>
                <button type="button" onClick={() => setStep(2)} className="rounded-xl bg-[#D9FF3F] text-[#0D0D0D] px-5 py-2 text-xs font-semibold cursor-pointer">Next: Select Participants →</button>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <label className="text-sm font-semibold block">2. Select {event.minMembers}–{event.maxMembers} Participant(s)</label>
                {event.participationType === 'group' && (
                  <input type="text" value={teamName} onChange={(e) => setTeamName(e.target.value)} placeholder="Group / Ensemble Name" className="w-full rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm" />
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto">
                  {myRoster.map((p) => {
                    const checked = selectedIds.includes(p.id)
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => toggleParticipant(p.id)}
                        className={cn('rounded-xl border p-3 text-left text-xs cursor-pointer', checked ? 'border-[#D9FF3F] bg-[#D9FF3F]/15' : 'border-current/15')}
                      >
                        <p className="font-semibold">{p.fullName}</p>
                        <p className="opacity-65">{p.chestNumber} • {p.course}</p>
                      </button>
                    )
                  })}
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setStep(1)} className="rounded-xl border border-current/20 px-4 py-2 text-xs cursor-pointer">← Back</button>
                  <button type="button" onClick={() => setStep(3)} className="rounded-xl bg-[#D9FF3F] text-[#0D0D0D] px-5 py-2 text-xs font-semibold cursor-pointer">Next: Upload Docs →</button>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <label className="text-sm font-semibold block">3. Attach Local Demo Documents (Not Uploaded Externally)</label>
                <div className="rounded-xl border border-dashed border-[#D9FF3F]/40 p-6 text-center space-y-2">
                  <Upload className="w-6 h-6 text-[#D9FF3F] mx-auto" />
                  <input
                    type="file"
                    onChange={(e) => setDocName(e.target.files?.[0]?.name ?? 'bonafide_demo.pdf')}
                    className="text-xs"
                  />
                  <p className="text-xs opacity-65">Selected: {docName}</p>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setStep(2)} className="rounded-xl border border-current/20 px-4 py-2 text-xs cursor-pointer">← Back</button>
                  <button type="button" onClick={() => setStep(4)} className="rounded-xl bg-[#D9FF3F] text-[#0D0D0D] px-5 py-2 text-xs font-semibold cursor-pointer">Review &amp; Submit →</button>
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-4">
                <h2 className="text-sm font-semibold">4. Final Review</h2>
                <div className="rounded-xl bg-current/5 p-4 text-xs space-y-1">
                  <p><strong>Event:</strong> {event.title}</p>
                  <p><strong>Selected Artists:</strong> {selectedIds.length}</p>
                  <p><strong>Document:</strong> {docName}</p>
                </div>
                {error && <p className="text-xs text-rose-400 font-medium">{error}</p>}
                <div className="flex gap-2">
                  <button type="button" onClick={() => setStep(3)} className="rounded-xl border border-current/20 px-4 py-2 text-xs cursor-pointer">← Back</button>
                  <button type="button" onClick={handleSubmit} className="rounded-xl bg-[#D9FF3F] text-[#0D0D0D] px-5 py-2 text-xs font-semibold cursor-pointer">Submit Registration</button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

export const LeaderEntriesPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const currentCollegeId = useFestStore((s) => s.currentCollegeId)
  const registrations = useFestStore((s) => s.registrations)
  const events = useFestStore((s) => s.events)
  const myRegs = registrations.filter((r) => r.collegeId === currentCollegeId)

  return (
    <div className="space-y-5">
      <h1 className="font-heading text-2xl font-bold">My Entries &amp; Document Status</h1>
      <div className="space-y-3">
        {myRegs.map((r) => {
          const ev = events.find((e) => e.id === r.eventId)
          return (
            <div key={r.id} className={cn('rounded-2xl border p-4 flex items-center justify-between', light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#161616] border-[#D9FF3F]/18')}>
              <div>
                <p className="font-semibold text-sm">{ev?.title}</p>
                <p className="text-xs opacity-70">Code {r.codeLetter} • {r.participantIds.length} artist(s) • Files: {r.uploadedFiles.join(', ')}</p>
              </div>
              <StatusBadge label={r.status} variant={r.status === 'approved' ? 'green' : r.status === 'rejected' ? 'danger' : 'gold'} />
            </div>
          )
        })}
      </div>
    </div>
  )
}

export const LeaderAppealsPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const currentCollegeId = useFestStore((s) => s.currentCollegeId)
  const appeals = useFestStore((s) => s.appeals).filter((a) => a.collegeId === currentCollegeId)
  const events = useFestStore((s) => s.events)
  const submitAppeal = useFestStore((s) => s.submitAppeal)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [eventId, setEventId] = useState(events[0]?.id ?? 'ev-1')

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    submitAppeal({ collegeId: currentCollegeId, eventId, title, description, documentName: 'appeal_attachment.pdf' })
    setTitle('')
    setDescription('')
  }

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-2xl font-bold">Appeals &amp; Support</h1>
      <form onSubmit={handleSubmit} className={cn('rounded-2xl border p-5 space-y-3 max-w-2xl', light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#161616] border-[#D9FF3F]/18')}>
        <select value={eventId} onChange={(e) => setEventId(e.target.value)} className="w-full rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm">
          {events.map((ev) => <option key={ev.id} value={ev.id} className="text-black">{ev.code} — {ev.title}</option>)}
        </select>
        <input type="text" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Appeal subject" className="w-full rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm" />
        <textarea required rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe the issue..." className="w-full rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm" />
        <button type="submit" className="rounded-xl bg-[#D9FF3F] text-[#0D0D0D] px-5 py-2 text-xs font-semibold cursor-pointer">Submit Appeal</button>
      </form>
      <div className="space-y-2">
        {appeals.map((a) => (
          <div key={a.id} className={cn('rounded-2xl border p-4 flex justify-between', light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#161616] border-[#D9FF3F]/18')}>
            <div>
              <p className="font-semibold text-sm">{a.title}</p>
              <p className="text-xs opacity-70">{a.description}</p>
            </div>
            <StatusBadge label={a.status} variant="gold" />
          </div>
        ))}
      </div>
    </div>
  )
}

export const LeaderCertificatesPage: React.FC = () => {
  const certificates = useFestStore((s) => s.certificates)
  const showToast = useFestStore((s) => s.showToast)
  return (
    <div className="space-y-5">
      <h1 className="font-heading text-2xl font-bold">College ID Cards &amp; Certificates</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {certificates.map((c) => (
          <div key={c.id} className="rounded-2xl border border-[#D9FF3F]/25 bg-[#161616] text-[#F5F2EA] p-5 flex items-center justify-between">
            <div>
              <span className="text-[11px] font-mono text-[#D9FF3F]">{c.verificationCode}</span>
              <h3 className="font-heading font-bold text-base mt-1">{c.recipientName}</h3>
              <p className="text-xs text-[#8E8E86]">{c.eventTitle} • {c.positionOrRole}</p>
            </div>
            <button type="button" onClick={() => showToast(`Simulated certificate download: ${c.verificationCode}`)} className="rounded-xl bg-[#D9FF3F] text-[#0D0D0D] px-3 py-2 text-xs font-semibold cursor-pointer">
              Preview
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
