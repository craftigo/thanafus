import React, { useEffect, useState } from 'react'
import { entryQuotaOf } from '@/utils/entryQuota'
import { RosterRescue } from '@/components/leader/RosterRescue'
import {
  StudentAvatar,
  StudentProfilePanel,
  rankLabel,
  studentCategoryLabel,
  studentInitials,
} from '@/components/leader/StudentProfilePanel'
import { buildStudentsPdf } from '@/utils/studentsPdf'
import { DeskStudentListButton } from '@/components/admin/DeskStudentListButton'
import { ConfirmDelete } from '@/components/ui/ConfirmDelete'
import { EditEntryModal } from '@/components/leader/EditEntryModal'
import { Link, useOutletContext } from 'react-router-dom'
import { motion } from 'motion/react'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Download,
  FileDown,
  KeyRound,
  Loader2,
  Lock,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Users,
} from 'lucide-react'
import { syncFestStateFromSupabase, useFestStore } from '@/store/useFestStore'
import { useCollegePhotos } from '@/lib/useCollegePhotos'
import { changeCollegePassword, describeLeaderSession } from '@/lib/supabaseAuth'
import { downloadCsvFile } from '@/utils/export'
import { buildTablePdf, downloadBlob, type PdfTableSection } from '@/utils/schedulePdf'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { Modal } from '@/components/ui/Modal'
import { CustomSelect } from '@/components/ui/CustomSelect'
import { PhotoCropper } from '@/components/ui/PhotoCropper'
import { AGE_CATEGORY_LABELS, ageRangeSummary, categoryFromDob } from '@/config/ageCategories'
import { collegeGateway, gatewayRegistrationOpen, gatewayShort } from '@/utils/gateways'
import { cn } from '@/utils/cn'
import { IdCardExport } from '@/components/admin/IdCardExport'
import { codeLabel } from '@/utils/participantCodes'
import type { AgeCategory, College, Registration } from '@/types'

/**
 * A college panel shows the college that is actually selected, or asks which one.
 *
 * It used to fall back to the first college in the list, so a selection that did not
 * survive (a saved copy from before the list changed, or a browser that could not
 * save the pick) quietly opened another college's panel.
 */
const LeaderCollegePicker: React.FC<{
  light: boolean
  colleges: College[]
  currentCollegeId: string
  onPick: (id: string) => void
  what: string
}> = ({ light, colleges, currentCollegeId, onPick, what }) => (
  <div className="mx-auto max-w-md space-y-4 py-10 text-center">
    <Users className="mx-auto h-7 w-7 text-[#F4A629]" />
    <div className="space-y-1">
      <h1 className="font-heading text-xl font-extrabold">Choose a college</h1>
      <p className="text-xs leading-relaxed opacity-70">
        {currentCollegeId
          ? 'The college this panel was showing is not in the list any more.'
          : 'This panel needs a college before it can open a roster.'}{' '}
        Pick one to open {what}.
      </p>
    </div>
    <CustomSelect
      value={currentCollegeId}
      onChange={onPick}
      ariaLabel="Choose a college"
      placeholder="Select a college"
      options={colleges.map((c) => ({
        value: c.id,
        label: `${c.shortName} (${c.code})`,
        group: c.district,
      }))}
    />
    <p className={cn('text-[11px]', light ? 'text-zinc-500' : 'text-zinc-400')}>
      {colleges.length} colleges in the list
    </p>
  </div>
)

/** The college switcher a staff member sees; a signed-in college leader never sees it. */
const LeaderCollegeSwitcher: React.FC<{
  colleges: College[]
  currentCollegeId: string
  onPick: (id: string) => void
}> = ({ colleges, currentCollegeId, onPick }) => (
  <CustomSelect
    value={currentCollegeId}
    onChange={onPick}
    ariaLabel="Switch college"
    className="w-56"
    placeholder="Select a college"
    options={colleges.map((c) => ({
      value: c.id,
      label: `${c.shortName} (${c.code})`,
      group: c.district,
    }))}
  />
)

export const LeaderDashboardPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const colleges = useFestStore((s) => s.colleges)
  const currentCollegeId = useFestStore((s) => s.currentCollegeId)
  const setCurrentCollege = useFestStore((s) => s.setCurrentCollege)
  const lockedCollegeSession = useFestStore((s) => s.lockedCollegeSession)
  const participants = useFestStore((s) => s.participants)
  const registrations = useFestStore((s) => s.registrations)
  const events = useFestStore((s) => s.events)

  const [showPasswordModal, setShowPasswordModal] = useState(false)
  const [currentPass, setCurrentPass] = useState('')
  const [newPass, setNewPass] = useState('')
  const [confirmPass, setConfirmPass] = useState('')
  const [passError, setPassError] = useState<string | null>(null)
  const [passSuccess, setPassSuccess] = useState(false)

  const college = colleges.find((c) => c.id === currentCollegeId)
  if (!college) {
    return (
      <LeaderCollegePicker
        light={light}
        colleges={colleges}
        currentCollegeId={currentCollegeId}
        onPick={setCurrentCollege}
        what="the college panel"
      />
    )
  }
  const myParticipants = participants.filter((p) => p.collegeId === college.id)
  const myRegs = registrations.filter((r) => r.collegeId === college.id)
  // The quota counts live entries, the way every rule counts them. A rejected entry is
  // still a row on the Entries page, where it can be replaced or removed, but it is not
  // an entry the college holds against the event list.
  const myLiveRegs = myRegs.filter((r) => r.status !== 'rejected')
  // One entry per event is the rule, so the events on the board are the quota: it follows
  // the event list instead of a fixed number. A college read from the public view carries
  // no quota of its own, and the count is never printed as "undefined".
  const entryQuota = entryQuotaOf(college, events.length)
  const overQuota = Math.max(0, myLiveRegs.length - entryQuota)

  // Rank is gateway-wise: the leader is ranked only against the colleges competing in their gateway.
  const myGateway = collegeGateway(college)
  const gatewayPool = colleges.filter((c) => collegeGateway(c) === myGateway)

  const card = cn('rounded-3xl p-5', light ? 'tf-card-light' : 'tf-card-dark')
  const mutedText = light ? 'text-zinc-500' : 'text-zinc-400'
  const quotaPct = entryQuota > 0 ? Math.min(100, Math.round((myLiveRegs.length / entryQuota) * 100)) : 0

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className={cn('text-xs font-medium', mutedText)}>
            {college.code} • {gatewayShort(myGateway)}
          </p>
          <h1 className="font-heading text-2xl font-semibold tracking-tight mt-0.5">{college.name}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setCurrentPass('')
              setNewPass('')
              setConfirmPass('')
              setPassError(null)
              setPassSuccess(false)
              setShowPasswordModal(true)
            }}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold cursor-pointer transition',
              light
                ? 'border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50'
                : 'border-white/[0.1] bg-white/[0.04] text-zinc-100 hover:bg-white/[0.08]'
            )}
          >
            <KeyRound className="w-3.5 h-3.5 text-[#C9A7F5]" /> Change Password
          </button>
          {!lockedCollegeSession && (
            <LeaderCollegeSwitcher
              colleges={colleges}
              currentCollegeId={college.id}
              onPick={setCurrentCollege}
            />
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Gateway Rank',
            val: `#${college.rank}`,
            badge: `of ${gatewayPool.length}`,
            to: '/leaderboard',
          },
          { label: 'Total Points', val: college.totalPoints, badge: 'Net Score', to: '/leaderboard' },
          { label: 'Participants', val: myParticipants.length, badge: 'Roster', to: '/leader/participants' },
          {
            label: 'Events',
            val: `${myLiveRegs.length}/${entryQuota}`,
            badge: overQuota > 0 ? `${overQuota} over` : `${quotaPct}% used`,
            to: '/leader/register',
          },
        ].map((kpi, idx) => (
          <motion.div
            key={kpi.label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.05, ease: [0.22, 1, 0.36, 1] }}
            whileHover={{ y: -2 }}
            className={cn(card, 'flex flex-col justify-between gap-3')}
          >
            <div className="flex items-center justify-between">
              <span className={cn('text-xs font-medium', mutedText)}>{kpi.label}</span>
              <Link
                to={kpi.to}
                className={cn(
                  'w-7 h-7 rounded-lg border flex items-center justify-center transition',
                  light
                    ? 'border-zinc-200 text-zinc-500 hover:text-zinc-900 hover:bg-zinc-50'
                    : 'border-white/[0.08] text-zinc-400 hover:text-white hover:bg-white/[0.06]'
                )}
              >
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-display text-3xl font-semibold tracking-tight tabular-nums">
                {kpi.val}
              </span>
              <span
                className={cn(
                  'px-2 py-0.5 rounded-full text-[10px] font-semibold tabular-nums',
                  light ? 'bg-zinc-100 text-zinc-600' : 'bg-white/[0.06] text-zinc-300'
                )}
              >
                {kpi.badge}
              </span>
            </div>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className={cn(card, 'lg:col-span-5 flex flex-col justify-between gap-5')}>
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#C9A7F5]">
              <Sparkles className="w-3.5 h-3.5" /> Contingent Actions
            </span>
            <p className="text-base font-semibold leading-snug">
              Manage your college roster, register for official programs, and download participant ID cards.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/leader/participants"
              className="rounded-full tf-gradient-pill px-4 py-2 text-xs font-bold transition hover:brightness-105"
            >
              Manage Roster
            </Link>
            <Link
              to="/leader/register"
              className={cn(
                'rounded-xl border px-4 py-2 text-xs font-semibold transition',
                light ? 'border-zinc-200 hover:bg-zinc-50' : 'border-white/[0.1] hover:bg-white/[0.05]'
              )}
            >
              Register Event →
            </Link>
          </div>
        </div>

        <div className={cn(card, 'lg:col-span-7 flex flex-col justify-between gap-4')}>
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold">Entry Quota Progress</h2>
              <p className={cn('text-[11px] mt-0.5', mutedText)}>
                Max 4 individual &amp; 3 group items per student • 1 entry per college in Hifz
              </p>
            </div>
            <span className="text-xs font-semibold text-[#C9A7F5] tabular-nums">
              {myLiveRegs.length} / {entryQuota}
            </span>
          </div>
          <div className="space-y-2">
            <div className={cn('h-2.5 rounded-full overflow-hidden', light ? 'bg-zinc-100' : 'bg-white/[0.06]')}>
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${quotaPct}%` }}
                transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                className="h-full rounded-full bg-gradient-to-r from-[#C9A7F5] via-[#6CD2F5] to-[#FCE08B]"
              />
            </div>
            <div className={cn('flex items-center justify-between text-[11px] tabular-nums', mutedText)}>
              <span>{quotaPct}% utilized</span>
              <span>
                {overQuota > 0
                  ? `${overQuota} over the ${entryQuota}-event quota`
                  : `${Math.max(0, entryQuota - myLiveRegs.length)} slots remaining`}
              </span>
            </div>
          </div>
        </div>
      </div>

      <Modal
        open={showPasswordModal}
        onClose={() => setShowPasswordModal(false)}
        title="Change Password"
        subtitle={`${college.name} (${college.code})`}
        light={light}
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            setPassError(null)
            if (newPass.trim().length < 4) {
              setPassError('New password must be at least 4 characters.')
              return
            }
            if (newPass !== confirmPass) {
              setPassError('New passwords do not match.')
              return
            }
            // The password is checked and changed in the database; it is never held in the app.
            const changed = await changeCollegePassword(currentPass, newPass.trim())
            if (!changed) {
              setPassError('Current password is incorrect.')
              return
            }
            setPassSuccess(true)
            setTimeout(() => setShowPasswordModal(false), 900)
          }}
          className="space-y-4"
        >
          <div>
            <label className="text-xs font-semibold block mb-1.5">Username (Locked)</label>
            <div className="relative">
              <Lock className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
              <input
                type="text"
                value={college.username || college.code}
                readOnly
                disabled
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-current/15 bg-current/5 text-sm font-mono opacity-75 cursor-not-allowed"
              />
            </div>
            <p className="text-[11px] opacity-60 mt-1">Username cannot be changed. Only password can be updated.</p>
          </div>

          <div>
            <label className="text-xs font-semibold block mb-1.5">Current Password</label>
            <input
              type="password"
              required
              value={currentPass}
              onChange={(e) => setCurrentPass(e.target.value)}
              placeholder="Enter current password"
              className="w-full rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm outline-none"
            />
          </div>

          <div>
            <label className="text-xs font-semibold block mb-1.5">New Password</label>
            <input
              type="password"
              required
              value={newPass}
              onChange={(e) => setNewPass(e.target.value)}
              placeholder="Enter new password"
              className="w-full rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm outline-none"
            />
          </div>

          <div>
            <label className="text-xs font-semibold block mb-1.5">Confirm New Password</label>
            <input
              type="password"
              required
              value={confirmPass}
              onChange={(e) => setConfirmPass(e.target.value)}
              placeholder="Re-enter new password"
              className="w-full rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm outline-none"
            />
          </div>

          {passError && (
            <p className="text-xs font-semibold text-rose-400">{passError}</p>
          )}
          {passSuccess && (
            <p className="text-xs font-semibold text-emerald-400 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" /> Password updated successfully!
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowPasswordModal(false)}
              className="rounded-xl border border-current/15 px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#38BDF8] text-[#111015] px-4 py-2 text-xs font-extrabold cursor-pointer"
            >
              Update Password
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

/** Largest photo a leader can pick. A phone camera photo is 3-8 MB, so the old 2 MB
 *  limit rejected almost every real photo; the cropper shrinks whatever arrives to the
 *  same 512x512 JPEG, so a big file costs the phone a moment of decoding and nothing
 *  more. */
const MAX_PHOTO_BYTES = 25 * 1024 * 1024

const categoryLabelFor = (category: AgeCategory): string =>
  category === 'junior'
    ? 'Junior'
    : category === 'senior'
      ? 'Senior'
      : category === 'kids'
        ? 'Kids'
        : category === 'sub_junior'
          ? 'Sub Junior'
          : 'Outside the cut-off'

export const LeaderParticipantsPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const currentCollegeId = useFestStore((s) => s.currentCollegeId)
  const participants = useFestStore((s) => s.participants)
  const colleges = useFestStore((s) => s.colleges)
  const addParticipant = useFestStore((s) => s.addParticipant)
  const deleteParticipant = useFestStore((s) => s.deleteParticipant)
  const [pendingDelete, setPendingDelete] = useState<{ id: string; name: string } | null>(null)
  const showToast = useFestStore((s) => s.showToast)

  const [openAdd, setOpenAdd] = useState(false)
  const [memberStep, setMemberStep] = useState<1 | 2 | 3>(1)
  const [savedMember, setSavedMember] = useState<{ name: string; chest: string } | null>(null)
  const [savedWasEdit, setSavedWasEdit] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [csvPreview, setCsvPreview] = useState<string[]>([])
  const [fullName, setFullName] = useState('')
  const [dob, setDob] = useState('')
  const [storedCategory, setStoredCategory] = useState<AgeCategory | null>(null)
  const [memberId, setMemberId] = useState('')
  const [photoName, setPhotoName] = useState('')
  const [photoUrl, setPhotoUrl] = useState('')
  const [cropFile, setCropFile] = useState<File | null>(null)
  const [photoError, setPhotoError] = useState('')
  const updateParticipant = useFestStore((s) => s.updateParticipant)
  const setCurrentCollege = useFestStore((s) => s.setCurrentCollege)
  const lockedCollegeSession = useFestStore((s) => s.lockedCollegeSession)
  // Photos come from their own table, one college at a time, as the roster is drawn.
  useCollegePhotos([currentCollegeId])

  const college = colleges.find((c) => c.id === currentCollegeId)
  if (!college) {
    return (
      <LeaderCollegePicker
        light={light}
        colleges={colleges}
        currentCollegeId={currentCollegeId}
        onPick={setCurrentCollege}
        what="its roster"
      />
    )
  }

  const myRoster = participants.filter((p) => p.collegeId === currentCollegeId)
  const collegeName = college.name
  const juniorCount = myRoster.filter((p) => p.ageCategory === 'junior').length
  const seniorCount = myRoster.filter((p) => p.ageCategory === 'senior').length


  const derivedCategory = categoryFromDob(dob)
  const derivedLabel = derivedCategory ? AGE_CATEGORY_LABELS[derivedCategory] : null

  // A chest number is what a student signs in with and checks in by, so two students
  // sharing one leaves the second unable to do either. Warn, but never block.
  const chestClash = (() => {
    const typed = memberId.trim().toUpperCase()
    if (!typed) return null
    return (
      myRoster.find(
        (p) => p.id !== editingId && p.chestNumber.trim().toUpperCase() === typed,
      ) ?? null
    )
  })()

  const softCard = cn('rounded-2xl border', light ? 'bg-[#F7F6F1] border-[#0D0D0D]/10' : 'bg-[#131216] border-white/[0.08]')
  const secondaryButton = cn(
    'inline-flex items-center justify-center gap-1.5 rounded-2xl border px-4 py-2.5 text-xs font-bold transition cursor-pointer',
    light ? 'border-[#0D0D0D]/15 text-[#0D0D0D] hover:bg-[#0D0D0D]/5' : 'border-white/15 text-[#F5F2EA] hover:bg-white/5',
  )
  const fieldLabel = 'block text-[10px] font-black uppercase tracking-[0.18em] opacity-60'
  const fieldInput = cn(
    'w-full rounded-2xl border border-current/20 bg-white/[0.04] px-3.5 py-2.5 text-sm transition',
    'focus:outline-none focus:border-[#F4A629] focus:ring-2 focus:ring-[#F4A629]/25',
  )
  const helperText = 'text-[11px] leading-relaxed opacity-60'

  const memberSteps = [
    { n: 1 as const, label: 'Details', short: 'Details', hint: 'Name, photo' },
    { n: 2 as const, label: 'Confirm', short: 'Confirm', hint: 'Final check' },
    { n: 3 as const, label: 'Done', short: 'Done', hint: 'Saved' },
  ]

  const resetForm = () => {
    setFullName('')
    setDob('')
    setStoredCategory(null)
    setMemberId('')
    setPhotoName('')
    setPhotoUrl('')
    setCropFile(null)
    setPhotoError('')
  }

  const closeMemberModal = () => {
    setOpenAdd(false)
    setMemberStep(1)
    setSavedMember(null)
  }

  const openNewMember = () => {
    setEditingId(null)
    resetForm()
    setSavedMember(null)
    setMemberStep(1)
    setOpenAdd(true)
  }

  const openEditMember = (id: string) => {
    const member = myRoster.find((p) => p.id === id)
    if (!member) return
    setEditingId(member.id)
    setFullName(member.fullName)
    setDob(member.dob || '')
    setStoredCategory(member.ageCategory)
    setMemberId(member.chestNumber)
    setPhotoName('')
    setPhotoUrl(member.photoUrl || '')
    setCropFile(null)
    setPhotoError('')
    setSavedMember(null)
    setMemberStep(1)
    setOpenAdd(true)
  }

  // Step 1 keeps the same checks the submit used to run: the fields are
  // required, a new member needs a photo, and the date of birth has to fall in
  // a configured range before anything can be confirmed.
  const handleDetailsSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!fullName.trim() || !memberId.trim() || !dob) return
    // A photo is required for a new member. Existing members without one can
    // still be edited; a photo is only required if they are adding it.
    if (!photoUrl && !editingId) {
      setPhotoError('A profile photo is required.')
      return
    }
    // The date of birth decides the category. A DOB that falls in no configured
    // range cannot be added at all; an edited member keeps the category already
    // stored on them.
    if (!derivedCategory && !editingId) return
    setMemberStep(2)
  }

  // Saving a member with a photo waits for the photo itself to reach the database, so
  // the leader sees "Saving photo..." instead of a card that shows initials until the
  // next refresh.
  const [savingMember, setSavingMember] = useState(false)
  const savePhotoNow = useFestStore((s) => s.savePhotoNow)

  // Step 2 saves the member, then step 3 confirms it.
  const commitMember = async () => {
    if (savingMember) return
    if (!fullName.trim() || !memberId.trim() || !dob) return
    if (!photoUrl && !editingId) {
      setPhotoError('A profile photo is required.')
      setMemberStep(1)
      return
    }
    const cleanChest = memberId.trim().toUpperCase()
    if (!derivedCategory && !editingId) return
    setSavingMember(true)
    try {
      setSavedWasEdit(Boolean(editingId))
      const ageCategory: AgeCategory = derivedCategory ?? storedCategory ?? 'general'
      const categoryLabel = categoryLabelFor(ageCategory)
      let personId = editingId
      if (editingId) {
        updateParticipant(editingId, {
          fullName: fullName.trim(),
          ageCategory,
          course: categoryLabel,
          chestNumber: cleanChest,
          dob,
          ...(photoUrl ? { photoUrl } : {}),
        })
        setEditingId(null)
      } else {
        const created = addParticipant({
          fullName: fullName.trim(),
          chestNumber: cleanChest,
          gender: 'Male',
          dob,
          phone: '',
          email: '',
          collegeId: currentCollegeId,
          course: categoryLabel,
          academicYear: categoryLabel,
          ageCategory,
          verified: true,
          idCardUploaded: true,
          bonafideUploaded: true,
          checkedIn: false,
          ...(photoUrl ? { photoUrl } : {}),
        })
        personId = created.id
      }
      // The member is on the roster either way; this only makes the photo wait.
      if (personId && photoUrl) await savePhotoNow(personId)
    } finally {
      setSavingMember(false)
    }
    setSavedMember({ name: fullName.trim(), chest: cleanChest })
    resetForm()
    setMemberStep(3)
  }

  const memberFooter =
    memberStep === 1 ? (
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={closeMemberModal}
          className="w-full rounded-2xl border border-current/20 px-5 py-3 text-sm font-bold transition hover:bg-current/5 cursor-pointer sm:w-auto"
        >
          Cancel
        </button>
        <button
          type="submit"
          form="member-form"
          disabled={!derivedCategory && !editingId}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-2xl bg-[#F4A629] px-5 py-3 text-sm font-extrabold text-[#0D0D0D] transition hover:brightness-105 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:brightness-100 sm:w-auto"
        >
          Next: Confirm <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    ) : memberStep === 2 ? (
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
        <button
          type="button"
          onClick={() => setMemberStep(1)}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-2xl border border-current/20 px-5 py-3 text-sm font-bold transition hover:bg-current/5 cursor-pointer sm:w-auto"
        >
          <ArrowLeft className="h-4 w-4" /> Back
        </button>
        <button
          type="button"
          onClick={commitMember}
          disabled={savingMember}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-2xl bg-[#F4A629] px-5 py-3 text-sm font-extrabold text-[#0D0D0D] transition hover:brightness-105 cursor-pointer disabled:cursor-not-allowed disabled:opacity-70 sm:w-auto"
        >
          {savingMember ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Saving photo...
            </>
          ) : (
            <>
              <Check className="h-4 w-4" /> {editingId ? 'Save Member' : 'Add Member'}
            </>
          )}
        </button>
      </div>
    ) : null

  return (
    <div className="max-w-3xl space-y-5">
      <div className="space-y-1">
        <p className="text-[10px] font-black uppercase tracking-[0.22em] text-[#F4A629]">Leader Command</p>
        <h1 className="font-heading text-2xl font-extrabold sm:text-3xl">College Participants Roster</h1>
        <p className="text-xs leading-relaxed opacity-70">
          Adding a participant immediately updates global festival statistics.
        </p>
      </div>

      <div className={cn(softCard, 'flex flex-col gap-4 p-4 lg:flex-row lg:items-center lg:justify-between')}>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-lg bg-[#F4A629]/15 px-2 py-1 text-[10px] font-bold text-[#F4A629]">
            {myRoster.length} {myRoster.length === 1 ? 'member' : 'members'}
          </span>
          <span className="rounded-lg bg-current/10 px-2 py-1 text-[10px] font-semibold">{juniorCount} Junior</span>
          <span className="rounded-lg bg-current/10 px-2 py-1 text-[10px] font-semibold">{seniorCount} Senior</span>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <label className={cn(secondaryButton, 'cursor-pointer')}>
            <Upload className="h-3.5 w-3.5" /> Bulk CSV Upload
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
            className={secondaryButton}
          >
            <Download className="h-3.5 w-3.5" /> CSV Template
          </button>
          <button
            type="button"
            onClick={openNewMember}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-2xl bg-[#F4A629] px-4 py-2.5 text-xs font-extrabold text-[#0D0D0D] transition hover:brightness-105 cursor-pointer sm:w-auto"
          >
            <Plus className="h-4 w-4" /> Add Member
          </button>
          {!lockedCollegeSession && (
            <LeaderCollegeSwitcher
              colleges={colleges}
              currentCollegeId={college.id}
              onPick={setCurrentCollege}
            />
          )}
        </div>
      </div>

      {csvPreview.length > 0 && (
        <div className={cn(softCard, 'space-y-1 border-[#F4A629]/35 p-4 text-xs')}>
          <p className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.18em] text-[#F4A629]">
            <Upload className="h-3.5 w-3.5" /> CSV preview
          </p>
          {csvPreview.map((line, i) => (
            <p key={i} className="opacity-80">{line}</p>
          ))}
        </div>
      )}

      <RosterRescue light={light} />

      <p className={cn(softCard, 'px-4 py-2.5 text-[11px] leading-relaxed opacity-75')}>
        Category comes from the date of birth, not from a choice: {ageRangeSummary()}.
      </p>

      {myRoster.length === 0 ? (
        <div className={cn(softCard, 'flex flex-col items-center gap-2 px-4 py-10 text-center')}>
          <Users className="h-6 w-6 text-[#F4A629]" />
          <p className="text-sm font-bold">No members on the roster yet</p>
          <p className="max-w-xs text-xs leading-relaxed opacity-65">
            Add each member once with their date of birth, CDIC number and a photo. They become selectable in event
            registration straight away.
          </p>
          <button
            type="button"
            onClick={openNewMember}
            className="mt-1 inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#F4A629] px-4 py-2.5 text-xs font-extrabold text-[#0D0D0D] transition hover:brightness-105 cursor-pointer"
          >
            <Plus className="h-4 w-4" /> Add the first member
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {myRoster.map((p) => (
            <div key={p.id} className={cn(softCard, 'flex items-center gap-3 p-3.5')}>
              {p.photoUrl ? (
                <img src={p.photoUrl} alt={p.fullName} className="h-12 w-12 shrink-0 rounded-xl object-cover ring-1 ring-current/10" />
              ) : (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#F4A629]/12 font-display text-sm font-bold text-[#F4A629]">
                  {p.avatarSeed}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="min-w-0 text-sm font-bold leading-snug break-words">{p.fullName}</p>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <span className="rounded-lg bg-[#F4A629]/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#F4A629]">
                    {p.chestNumber}
                  </span>
                  {p.codeLetter ? (
                    <span className="rounded-lg border border-[#F4A629]/30 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#F4A629]">
                      Code {p.codeLetter}
                    </span>
                  ) : null}
                  <span className="text-[11px] opacity-60">
                    {categoryLabelFor(p.ageCategory)}
                    {p.dob ? ` (born ${p.dob})` : ''} • {p.gender}
                  </span>
                </div>
              </div>
              <div className="flex shrink-0 flex-col items-stretch gap-1.5">
                <button
                  type="button"
                  onClick={() => openEditMember(p.id)}
                  className={cn(
                    'rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition cursor-pointer',
                    light ? 'border-[#0D0D0D]/15 hover:bg-[#0D0D0D]/5' : 'border-white/15 hover:bg-white/5',
                  )}
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => setPendingDelete({ id: p.id, name: p.fullName })}
                  className="rounded-xl p-1.5 text-[#FF6B4A] transition hover:bg-[#FF6B4A]/10 cursor-pointer"
                  aria-label={`Delete ${p.fullName}`}
                >
                  <Trash2 className="mx-auto h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDelete
        open={Boolean(pendingDelete)}
        title="Delete this student?"
        what={pendingDelete ? `${pendingDelete.name} will be removed from the roster.` : ''}
        detail="Their entries stay as they are; only this student record goes."
        confirmLabel="Delete student"
        light={light}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) deleteParticipant(pendingDelete.id)
          setPendingDelete(null)
        }}
      />

      <Modal
        open={openAdd}
        onClose={closeMemberModal}
        title={
          memberStep === 3
            ? savedWasEdit
              ? 'Member updated'
              : 'Member added'
            : editingId
              ? 'Edit Team Member'
              : 'Add New Team Member'
        }
        subtitle={
          memberStep === 3
            ? 'The roster and the festival counts are already updated.'
            : memberStep === 2
              ? 'Check the details below, then save.'
              : editingId
                ? 'Saving updates the roster straight away.'
                : `Added to ${collegeName ?? 'your college'} and counted immediately.`
        }
        light={light}
        maxWidth="max-w-lg"
        sheetOnMobile
        footer={memberStep === 3 ? undefined : memberFooter}
      >
        <ol className="mb-4 grid grid-cols-3 gap-2" aria-label="Member steps">
          {memberSteps.map((s) => {
            const done = memberStep > s.n
            const current = memberStep === s.n
            return (
              <li
                key={s.n}
                aria-current={current ? 'step' : undefined}
                className={cn(
                  'flex items-center gap-2 rounded-2xl border p-2.5 transition',
                  current
                    ? light
                      ? 'border-[#F4A629] bg-[#F4A629]/10'
                      : 'border-[#F4A629]/60 bg-[#F4A629]/10'
                    : done
                      ? light
                        ? 'border-emerald-600/30 bg-emerald-600/5'
                        : 'border-emerald-500/30 bg-emerald-500/10'
                      : light
                        ? 'border-[#0D0D0D]/10 bg-white'
                        : 'border-white/10 bg-white/[0.02]',
                )}
              >
                <span
                  className={cn(
                    'grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-black',
                    done
                      ? 'bg-emerald-500/20 text-emerald-400'
                      : current
                        ? 'bg-[#F4A629] text-[#0D0D0D]'
                        : light
                          ? 'bg-[#0D0D0D]/10 text-[#0D0D0D]/60'
                          : 'bg-white/10 text-[#F5F2EA]/70',
                  )}
                >
                  {done ? <Check className="h-4 w-4" /> : s.n}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[11px] font-bold">{s.label}</span>
                  <span className="hidden truncate text-[10px] opacity-60 sm:block">{s.hint}</span>
                </span>
              </li>
            )
          })}
        </ol>

        {memberStep === 1 && (
          <form id="member-form" onSubmit={handleDetailsSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="member-name" className={fieldLabel}>
                  Full Name <span className="text-[#F4A629]">*</span>
                </label>
                <input
                  id="member-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Basil Rahman"
                  className={fieldInput}
                />
                <p className={helperText}>As it should appear on the ID card.</p>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="member-dob" className={fieldLabel}>
                  Date of Birth <span className="text-[#F4A629]">*</span>
                </label>
                <input
                  id="member-dob"
                  type="date"
                  required
                  value={dob}
                  max={new Date().toISOString().slice(0, 10)}
                  onChange={(e) => setDob(e.target.value)}
                  aria-label="Date of Birth"
                  className={cn(fieldInput, !light && '[color-scheme:dark]')}
                />
                {derivedLabel ? (
                  <p className="flex items-center gap-1.5 text-[11px]">
                    <span className="rounded-lg bg-[#F4A629]/15 px-2 py-1 font-bold text-[#F4A629]">
                      Category: {derivedLabel}
                    </span>
                  </p>
                ) : dob ? (
                  <p className="text-[11px] font-semibold leading-relaxed text-[#FF6B4A]" role="alert">
                    This age is not suitable for either category.
                    {editingId && storedCategory ? ` This member keeps ${categoryLabelFor(storedCategory)}.` : ''}
                  </p>
                ) : (
                  <p className={helperText}>The category is set from the date of birth.</p>
                )}
                <p className="text-[10px] leading-relaxed opacity-45">{ageRangeSummary()}</p>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="member-cdic" className={fieldLabel}>
                CDIC Number <span className="text-[#F4A629]">*</span>
              </label>
              <input
                id="member-cdic"
                type="text"
                required
                value={memberId}
                onChange={(e) => setMemberId(e.target.value.toUpperCase())}
                placeholder="e.g. TH 001"
                className={cn(fieldInput, 'font-mono uppercase')}
              />
              <p className={helperText}>The CDIC number printed on the member's ID card.</p>
              {chestClash && (
                <div className="rounded-xl border border-[#F4A629]/50 bg-[#F4A629]/10 px-3 py-2.5" role="alert">
                  <p className="text-[11px] font-bold leading-relaxed text-[#F4A629]">
                    {chestClash.chestNumber} is already used by {chestClash.fullName} on this college's roster.
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed opacity-75">
                    If you save it again, two students share one chest number and the second one will not be able to
                    sign in or check in. Use the number printed on this student's own ID card.
                  </p>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <label className={fieldLabel}>
                Profile Photo {editingId ? <span className="opacity-60">(optional when editing)</span> : <span className="text-[#F4A629]">*</span>}
              </label>
              <div
                className={cn(
                  'flex items-center gap-3 rounded-2xl border p-3',
                  photoError
                    ? 'border-[#E45231]/60 bg-[#E45231]/8'
                    : 'border-current/20 bg-white/[0.04]',
                )}
              >
                {photoUrl ? (
                  <img
                    src={photoUrl}
                    alt="Cropped profile photo"
                    className="h-16 w-16 shrink-0 rounded-xl object-cover ring-1 ring-current/10"
                  />
                ) : (
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-dashed border-current/25">
                    <Upload className="h-5 w-5 opacity-35" />
                  </div>
                )}
                <div className="min-w-0 flex-1 space-y-1.5">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#F4A629] px-3 py-2 text-[11px] font-extrabold text-[#0D0D0D] transition hover:brightness-105">
                    {photoUrl ? 'Change photo' : 'Choose photo'}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0]
                        e.target.value = ''
                        if (!file) return
                        if (!file.type.startsWith('image/')) {
                          setPhotoError('Photo must be an image file.')
                          return
                        }
                        if (file.size > MAX_PHOTO_BYTES) {
                          setPhotoError('Photo must be under 25 MB')
                          return
                        }
                        setPhotoError('')
                        setCropFile(file)
                      }}
                    />
                  </label>
                  <p className="truncate text-[11px] opacity-55">
                    {photoUrl ? photoName || 'Photo ready' : 'No file chosen'}
                  </p>
                </div>
              </div>
              {photoError ? (
                <p className="flex items-start gap-1.5 text-[11px] font-semibold leading-relaxed text-[#FF6B4A]" role="alert">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  {photoError}
                </p>
              ) : photoUrl ? (
                <p className={helperText}>Cropped square and saved with the member.</p>
              ) : editingId ? (
                <p className={helperText}>This member has no photo yet. Add one, or save without.</p>
              ) : (
                <p className={helperText}>Up to 2 MB. You crop it to a square right after choosing.</p>
              )}
            </div>
          </form>
        )}

        {memberStep === 2 && (
          <div className="space-y-4">
            <div className={cn(softCard, 'overflow-hidden')}>
              <div className="flex items-center gap-2 border-b border-current/10 px-4 py-3">
                <ClipboardList className="h-4 w-4 text-[#F4A629]" />
                <p className="text-xs font-bold">Member summary</p>
              </div>
              <div className="flex items-center gap-3 px-4 py-3">
                {photoUrl ? (
                  <img src={photoUrl} alt="Profile photo" className="h-14 w-14 shrink-0 rounded-xl object-cover ring-1 ring-current/10" />
                ) : (
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-dashed border-current/25">
                    <Upload className="h-5 w-5 opacity-35" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold">{fullName.trim() || 'Unnamed member'}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <span className="rounded-lg bg-[#F4A629]/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#F4A629]">
                      {memberId.trim().toUpperCase() || '—'}
                    </span>
                    <span className="text-[11px] opacity-60">{derivedLabel ?? (storedCategory ? categoryLabelFor(storedCategory) : '—')}</span>
                  </div>
                </div>
              </div>
              <dl className="divide-y divide-current/10 border-t border-current/10 text-xs">
                <div className="flex flex-col gap-0.5 px-4 py-2.5 sm:flex-row sm:gap-3">
                  <dt className="shrink-0 font-semibold opacity-65 sm:w-36">Full name</dt>
                  <dd>{fullName.trim() || '—'}</dd>
                </div>
                <div className="flex flex-col gap-0.5 px-4 py-2.5 sm:flex-row sm:gap-3">
                  <dt className="shrink-0 font-semibold opacity-65 sm:w-36">Date of birth</dt>
                  <dd>{dob || '—'}</dd>
                </div>
                <div className="flex flex-col gap-0.5 px-4 py-2.5 sm:flex-row sm:gap-3">
                  <dt className="shrink-0 font-semibold opacity-65 sm:w-36">Category</dt>
                  <dd>{derivedLabel ?? (storedCategory ? categoryLabelFor(storedCategory) : '—')}</dd>
                </div>
                <div className="flex flex-col gap-0.5 px-4 py-2.5 sm:flex-row sm:gap-3">
                  <dt className="shrink-0 font-semibold opacity-65 sm:w-36">CDIC number</dt>
                  <dd className="font-mono">{memberId.trim().toUpperCase() || '—'}</dd>
                </div>
                <div className="flex flex-col gap-0.5 px-4 py-2.5 sm:flex-row sm:gap-3">
                  <dt className="shrink-0 font-semibold opacity-65 sm:w-36">Photo</dt>
                  <dd>{photoUrl ? 'Cropped and ready' : 'None'}</dd>
                </div>
              </dl>
            </div>
            {chestClash && (
              <div className="rounded-xl border border-[#F4A629]/50 bg-[#F4A629]/10 px-3 py-2.5" role="alert">
                <p className="text-[11px] font-bold leading-relaxed text-[#F4A629]">
                  {chestClash.chestNumber} is already used by {chestClash.fullName} on this college's roster.
                </p>
                <p className="mt-1 text-[11px] leading-relaxed opacity-75">
                  Saving will leave two students with one chest number, and the second one will not be able to sign in
                  or check in. Use Back to change the number.
                </p>
              </div>
            )}
            <p className={helperText}>
              Nothing is saved until you press {editingId ? 'Save Member' : 'Add Member'}. Use Back to change anything.
            </p>
          </div>
        )}

        {memberStep === 3 && (
          <div className="space-y-4 py-2 text-center">
            <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-emerald-500/15">
              <CheckCircle2 className="h-9 w-9 text-emerald-400" />
            </div>
            <div className="space-y-1.5">
              <p className="mx-auto max-w-sm text-xs leading-relaxed opacity-75">
                {savedMember ? (
                  <>
                    <strong>{savedMember.name}</strong> ({savedMember.chest}) is on{' '}
                    {collegeName ?? 'your college'}'s roster and can be picked in event registration now.
                  </>
                ) : (
                  'The roster and the festival counts are already updated.'
                )}
              </p>
            </div>
            <div className="mx-auto flex w-full max-w-sm flex-col gap-2">
              <button
                type="button"
                onClick={closeMemberModal}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-2xl bg-[#F4A629] px-5 py-3 text-sm font-extrabold text-[#0D0D0D] transition hover:brightness-105 cursor-pointer"
              >
                Done
              </button>
              {!savedWasEdit && (
                <button
                  type="button"
                  onClick={() => {
                    setSavedMember(null)
                    setMemberStep(1)
                  }}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-2xl border border-current/20 px-5 py-3 text-sm font-bold transition hover:bg-current/5 cursor-pointer"
                >
                  <Plus className="h-4 w-4" /> Add another
                </button>
              )}
            </div>
          </div>
        )}

        {cropFile && (
          <PhotoCropper
            file={cropFile}
            light={light}
            onCancel={() => setCropFile(null)}
            onDone={(dataUrl) => {
              setPhotoUrl(dataUrl)
              setPhotoName(cropFile.name)
              setCropFile(null)
              setPhotoError('')
            }}
          />
        )}
      </Modal>
    </div>
  )
}

export const LeaderStudentsPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const currentCollegeId = useFestStore((s) => s.currentCollegeId)
  const participants = useFestStore((s) => s.participants)
  const registrations = useFestStore((s) => s.registrations)
  const events = useFestStore((s) => s.events)
  const scores = useFestStore((s) => s.scores)
  const colleges = useFestStore((s) => s.colleges)
  const setCurrentCollege = useFestStore((s) => s.setCurrentCollege)
  const lockedCollegeSession = useFestStore((s) => s.lockedCollegeSession)
  const [openStudentId, setOpenStudentId] = useState<string | null>(null)
  const [loadingLive, setLoadingLive] = useState(false)
  useCollegePhotos([currentCollegeId])

  const college = colleges.find((c) => c.id === currentCollegeId)
  if (!college) {
    return (
      <div className="max-w-3xl">
        <LeaderCollegePicker
          light={light}
          colleges={colleges}
          currentCollegeId={currentCollegeId}
          onPick={setCurrentCollege}
          what="its students"
        />
      </div>
    )
  }
  const roster = participants
    .filter((p) => p.collegeId === currentCollegeId)
    .sort(
      (a, b) =>
        (a.chestNumber || '').localeCompare(b.chestNumber || '', undefined, { numeric: true }) ||
        a.fullName.localeCompare(b.fullName),
    )

  const softCard = cn(
    'rounded-2xl border',
    light ? 'bg-[#F7F6F1] border-[#0D0D0D]/10' : 'bg-[#131216] border-white/[0.08]',
  )

  if (openStudentId) {
    return (
      <div className="max-w-3xl">
        <StudentProfilePanel
          studentId={openStudentId}
          light={light}
          onBack={() => setOpenStudentId(null)}
          backLabel="Students"
        />
      </div>
    )
  }

  const entriesOf = (id: string) => registrations.filter((r) => (r.participantIds ?? []).includes(id)).length
  const myEntries = registrations.filter((r) => r.collegeId === currentCollegeId).length
  const juniorCount = roster.filter((p) => p.ageCategory === 'junior').length
  const seniorCount = roster.filter((p) => p.ageCategory === 'senior').length

  /**
   * The printed list: one block per student with the programs they are entered in,
   * read from the same rows this page shows. Nothing is written anywhere.
   */
  const exportStudentsPdf = async () => {
    const students = roster.map((person) => {
      const theirRegs = registrations
        .filter((reg) => (reg.participantIds ?? []).includes(person.id))
        .sort((a, b) => {
          const codeA = events.find((e) => e.id === a.eventId)?.code ?? ''
          const codeB = events.find((e) => e.id === b.eventId)?.code ?? ''
          return codeA.localeCompare(codeB)
        })
      return {
        fullName: person.fullName,
        chestNumber: person.chestNumber || '',
        codeLetter: person.codeLetter ?? '',
        category: studentCategoryLabel(person.ageCategory),
        dob: person.dob || '',
        programs: theirRegs.map((reg) => {
          const event = events.find((e) => e.id === reg.eventId)
          const score = scores.find((sc) => sc.registrationId === reg.id)
          const team = (reg.participantIds ?? []).length > 1
          return {
            code: event?.code ?? '',
            title: event?.title ?? 'Event removed',
            entryCode: reg.codeLetter || '',
            type: team ? ('Group' as const) : ('Individual' as const),
            status: reg.status.charAt(0).toUpperCase() + reg.status.slice(1),
            score: score
              ? [String(score.totalScore), score.grade ?? '', score.position ? rankLabel(score.position) : '']
                  .filter(Boolean)
                  .join('  ·  ')
              : '',
          }
        }),
      }
    })
    const blob = await buildStudentsPdf({
      collegeName: college?.name ?? 'College',
      collegeCode: college?.code ?? '',
      generatedAt: new Date(),
      students,
    })
    downloadBlob(blob, `thanafus-students-${college?.code ?? 'college'}.pdf`)
  }

  return (
    <div className="max-w-3xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-[10px] font-black uppercase tracking-[0.22em] text-[#F4A629]">Leader Command</p>
          <h1 className="font-heading text-2xl font-extrabold sm:text-3xl">Students</h1>
          <p className="text-xs leading-relaxed opacity-70">
            {college?.name ?? 'Your college'} — tap a student to see their details and every program they are entered in.
          </p>
        </div>
        {roster.length > 0 && (
          <DeskStudentListButton
            participantIds={roster.map((person) => person.id)}
            scope={college?.name ?? 'My college'}
            className="px-4 py-2.5 text-xs"
          />
        )}
        {roster.length > 0 && (
          <button
            type="button"
            onClick={exportStudentsPdf}
            className="inline-flex items-center gap-2 rounded-xl bg-[#F4A629] px-4 py-2 text-xs font-bold text-[#0D0D0D] transition hover:brightness-105 cursor-pointer"
          >
            <FileDown className="h-4 w-4" /> Export PDF
          </button>
        )}
        {!lockedCollegeSession && (
          <LeaderCollegeSwitcher
            colleges={colleges}
            currentCollegeId={college.id}
            onPick={setCurrentCollege}
          />
        )}
      </div>

      <div className={cn(softCard, 'flex flex-wrap items-center gap-1.5 p-4')}>
        <span className="rounded-lg bg-[#F4A629]/15 px-2 py-1 text-[10px] font-bold text-[#F4A629]">
          {roster.length} {roster.length === 1 ? 'student' : 'students'}
        </span>
        <span className="rounded-lg bg-current/10 px-2 py-1 text-[10px] font-semibold">{juniorCount} Junior</span>
        <span className="rounded-lg bg-current/10 px-2 py-1 text-[10px] font-semibold">{seniorCount} Senior</span>
        {roster.length !== juniorCount + seniorCount && (
          <span className="rounded-lg bg-current/10 px-2 py-1 text-[10px] font-semibold">
            {roster.length - juniorCount - seniorCount} General
          </span>
        )}
      </div>

      {roster.length === 0 ? (
        <div className={cn(softCard, 'flex flex-col items-center gap-2 px-4 py-10 text-center')}>
          <Users className="h-6 w-6 text-[#F4A629]" />
          <p className="text-sm font-bold">No students on the roster yet</p>
          <p className="max-w-sm text-xs leading-relaxed opacity-65">
            {myEntries > 0
              ? `${college.name} has ${myEntries} ${myEntries === 1 ? 'entry' : 'entries'} in the shared database, but none of its students are on the roster this panel can see. The roster was never sent from the college's browser.`
              : `${college.name} has no students on the roster this panel can see. If the college has added them, load the shared database first.`}
          </p>
          <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              disabled={loadingLive}
              onClick={() => {
                setLoadingLive(true)
                void syncFestStateFromSupabase(true).finally(() => setLoadingLive(false))
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-current/20 px-4 py-2.5 text-xs font-bold transition hover:bg-current/5 cursor-pointer disabled:opacity-50"
            >
              {loadingLive ? 'Loading…' : 'Load from database'}
            </button>
            <Link
              to="/leader/participants"
              className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#F4A629] px-4 py-2.5 text-xs font-extrabold text-[#0D0D0D] transition hover:brightness-105"
            >
              Go to Roster
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {roster.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setOpenStudentId(p.id)}
              aria-label={`Open ${p.fullName}`}
              className={cn(softCard, 'flex items-center gap-3 p-3.5 text-left transition cursor-pointer hover:border-[#F4A629]/45')}
            >
              {p.photoUrl ? (
                <img
                  src={p.photoUrl}
                  alt={p.fullName}
                  className="h-12 w-12 shrink-0 rounded-xl object-cover ring-1 ring-current/10"
                />
              ) : (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#F4A629]/12 font-display text-sm font-bold text-[#F4A629]">
                  {studentInitials(p.fullName || p.avatarSeed || '')}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="min-w-0 text-sm font-bold leading-snug break-words">{p.fullName}</p>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <span className="rounded-lg bg-[#F4A629]/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#F4A629]">
                    {p.chestNumber || '—'}
                  </span>
                  {p.codeLetter ? (
                    <span className="rounded-lg border border-[#F4A629]/30 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#F4A629]">
                      {p.codeLetter}
                    </span>
                  ) : (
                    <span className="rounded-lg border border-current/20 px-1.5 py-0.5 text-[10px] font-semibold opacity-55">
                      No code yet
                    </span>
                  )}
                  <span className="text-[11px] opacity-60">
                    {studentCategoryLabel(p.ageCategory)}
                    {p.dob ? ` (born ${p.dob})` : ''}
                  </span>
                </div>
                <p className="mt-1 text-[10px] opacity-55">
                  {entriesOf(p.id)} {entriesOf(p.id) === 1 ? 'program' : 'programs'}
                </p>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 opacity-45" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export const LeaderRegisterEventPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const events = useFestStore((s) => s.events)
  const participants = useFestStore((s) => s.participants)
  const registrations = useFestStore((s) => s.registrations)
  const currentCollegeId = useFestStore((s) => s.currentCollegeId)
  const colleges = useFestStore((s) => s.colleges)
  const registrationOpen = useFestStore((s) => s.registrationOpen)
  const registrationGateways = useFestStore((s) => s.registrationGateways)
  const submitRegistration = useFestStore((s) => s.submitRegistration)
  // The gateway this college registers in. Its window, not the whole fest's, decides
  // whether a new entry can be filed today.
  const myCollege = colleges.find((c) => c.id === currentCollegeId)
  const myGateway = myCollege ? collegeGateway(myCollege) : ''
  const entriesClosed =
    Boolean(myGateway) && !gatewayRegistrationOpen({ registrationOpen, registrationGateways }, myGateway)

  const [step, setStep] = useState(1)
  const [catTab, setCatTab] = useState<'all' | 'junior' | 'senior' | 'general'>('all')
  const [eventId, setEventId] = useState(events[0]?.id ?? 'ev-1')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [teamName, setTeamName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  // Which entry the review screen is about, and whether the shared database has it yet.
  const [lastEntryId, setLastEntryId] = useState<string | null>(null)
  const [retryingSave, setRetryingSave] = useState(false)
  const pendingRegistrations = useFestStore((s) => s.pendingRegistrations)
  const saveRegistrationNow = useFestStore((s) => s.saveRegistrationNow)
  // A browser signed in as the Super Admin (or as anything that is not this college) can
  // fill this form, and the database then refuses the entry. Say so before the work.
  const [sessionWarning, setSessionWarning] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    void describeLeaderSession().then((session) => {
      if (!alive) return
      if (session.kind === 'admin') {
        setSessionWarning(
          "This browser is signed in as the Super Admin, not as a college. The shared database only accepts entries from the college's own login, so an entry added here stays on this device. Sign out and sign in with the college's username (DSAHFZ...) to register.",
        )
      } else if (session.kind === 'other') {
        setSessionWarning(
          "This browser is signed in with an account that is not a college account, so the shared database will refuse entries added here. Sign in with the college's own username and password to register.",
        )
      } else if (session.kind === 'signed-out') {
        setSessionWarning(
          "This browser is not signed in to the shared database, so an entry added here stays on this device. Sign in with the college's username and password to register.",
        )
      } else {
        setSessionWarning(null)
      }
    })
    return () => {
      alive = false
    }
  }, [])

  const filteredEvents = events.filter((ev) => catTab === 'all' || ev.ageCategories.includes(catTab))
  const event = events.find((e) => e.id === eventId) ?? filteredEvents[0] ?? events[0]
  if (!event) {
    return <div className="p-6 text-sm text-slate-400">No events available for registration yet.</div>
  }
  const myRoster = participants.filter((p) => p.collegeId === currentCollegeId)
  const isHifzEvent = (title: string) => /\bhifz\b/i.test(title)
  const collegeAlreadyEntered = registrations.some(
    (r) => r.eventId === event.id && r.collegeId === currentCollegeId && r.status !== 'rejected'
  )

  const getStudentQuota = (pid: string) => {
    const student = myRoster.find((p) => p.id === pid)
    const sRegs = registrations.filter((r) => r.status !== 'rejected' && r.participantIds.includes(pid))
    const indCount = sRegs.filter((r) => events.find((e) => e.id === r.eventId)?.participationType === 'individual').length
    const grpCount = sRegs.filter((r) => {
      const ev = events.find((e) => e.id === r.eventId)
      return ev && ev.participationType !== 'individual'
    }).length
    const hasHifz = sRegs.some((r) => {
      const ev = events.find((e) => e.id === r.eventId)
      return ev ? isHifzEvent(ev.title) : false
    })
    let blockedReason: string | null = null
    if (student && !event.ageCategories.includes('general') && !event.ageCategories.includes(student.ageCategory)) {
      blockedReason = `Only ${event.ageCategories.join('/')} category eligible`
    } else if (event.participationType === 'individual' && indCount >= 4) {
      blockedReason = 'Limit reached (4/4 Individual)'
    } else if (event.participationType !== 'individual' && grpCount >= 3) {
      blockedReason = 'Limit reached (3/3 Group)'
    } else if (isHifzEvent(event.title) && hasHifz) {
      blockedReason = 'Limit reached (1/1 Hifz)'
    } else if (!selectedIds.includes(pid) && selectedIds.length >= event.maxMembers) {
      blockedReason = `Team limit reached (Max ${event.maxMembers})`
    }
    return { indCount, grpCount, hasHifz, blockedReason }
  }

  const toggleParticipant = (id: string) => {
    setError(null)
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id)
      if (prev.length >= event.maxMembers) {
        setError(`Limit Reached: ${event.title} allows maximum ${event.maxMembers} participant(s).`)
        return prev
      }
      return [...prev, id]
    })
  }

  const handleSubmit = () => {
    setError(null)
    const res = submitRegistration({
      eventId: event.id,
      collegeId: currentCollegeId,
      participantIds: selectedIds,
      teamName: event.participationType === 'group' ? teamName || 'Campus Ensemble' : undefined,
      accompanistsCount: 0,
      uploadedFiles: [],
    })
    if (!res.ok) {
      setError(res.error ?? 'Validation error')
    } else {
      setSuccess(true)
      setLastEntryId(res.id ?? null)
      setSelectedIds([])
    }
  }

  const steps = [
    { n: 1 as const, label: 'Choose event', short: 'Event', hint: 'Category & rules' },
    { n: 2 as const, label: 'Participants', short: 'Team', hint: 'Pick the team' },
    { n: 3 as const, label: 'Review', short: 'Review', hint: 'Confirm & submit' },
  ]

  const panel = cn(
    'rounded-3xl border p-5 sm:p-6',
    light ? 'bg-white border-[#0D0D0D]/10 shadow-sm' : 'bg-[#17161B] border-white/[0.08] shadow-xl',
  )
  const softCard = cn('rounded-2xl border', light ? 'bg-[#F7F6F1] border-[#0D0D0D]/10' : 'bg-[#131216] border-white/[0.08]')
  const primaryButton = cn(
    'w-full rounded-2xl px-5 py-3 text-sm font-extrabold inline-flex items-center justify-center gap-2 transition',
    'bg-[#F4A629] text-[#0D0D0D] hover:brightness-105 cursor-pointer',
  )
  const secondaryButton = cn(
    'rounded-2xl border px-5 py-3 text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer',
    light ? 'border-[#0D0D0D]/15 text-[#0D0D0D] hover:bg-[#0D0D0D]/5' : 'border-white/15 text-[#F5F2EA] hover:bg-white/5',
  )
  const stepTitle = (n: number, title: string, help: string) => (
    <div className="space-y-1">
      <p className="text-[10px] font-black uppercase tracking-[0.22em] text-[#F4A629]">Step {n} of 3</p>
      <h2 className="font-heading text-lg sm:text-xl font-extrabold">{title}</h2>
      <p className="text-xs opacity-70 leading-relaxed">{help}</p>
    </div>
  )

  return (
    <div className="space-y-5 max-w-3xl">
      <div className="space-y-1">
        <p className="text-[10px] font-black uppercase tracking-[0.22em] text-[#F4A629]">Leader Command</p>
        <h1 className="font-heading text-2xl sm:text-3xl font-extrabold">Event Registration</h1>
        <p className="text-xs opacity-70">Three quick steps. Eligibility and college limits are checked as you go.</p>
      </div>

      <ol className="grid grid-cols-3 gap-2 sm:gap-3" aria-label="Registration steps">
        {steps.map((s) => {
          const done = step > s.n
          const current = step === s.n
          return (
            <li
              key={s.n}
              aria-current={current ? 'step' : undefined}
              className={cn(
                'rounded-2xl border p-2.5 sm:p-3 flex items-center gap-2.5 transition',
                current
                  ? light
                    ? 'border-[#F4A629] bg-[#F4A629]/10'
                    : 'border-[#F4A629]/60 bg-[#F4A629]/10'
                  : done
                    ? light
                      ? 'border-emerald-600/30 bg-emerald-600/5'
                      : 'border-emerald-500/30 bg-emerald-500/10'
                    : light
                      ? 'border-[#0D0D0D]/10 bg-white'
                      : 'border-white/10 bg-white/[0.02]',
              )}
            >
              <span
                className={cn(
                  'grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-black',
                  done
                    ? 'bg-emerald-500/20 text-emerald-400'
                    : current
                      ? 'bg-[#F4A629] text-[#0D0D0D]'
                      : light
                        ? 'bg-[#0D0D0D]/10 text-[#0D0D0D]/60'
                        : 'bg-white/10 text-[#F5F2EA]/70',
                )}
              >
                {done ? <Check className="h-4 w-4" /> : s.n}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-[11px] font-bold">
                  <span className="sm:hidden">{s.short}</span>
                  <span className="hidden sm:inline">{s.label}</span>
                </span>
                <span className="hidden truncate text-[10px] opacity-60 sm:block">{s.hint}</span>
              </span>
            </li>
          )
        })}
      </ol>

      <div className={panel}>
        {entriesClosed && !success ? (
          <div
            className={cn(
              'mb-4 flex items-start gap-2.5 rounded-2xl border px-3.5 py-3',
              light ? 'border-[#B45309]/35 bg-[#B45309]/[0.06]' : 'border-[#F4A629]/40 bg-[#F4A629]/10',
            )}
          >
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#F4A629]" />
            <div className="space-y-0.5">
              <p className="text-xs font-semibold">Registration is closed for {gatewayShort(myGateway)}</p>
              <p className="text-[11px] opacity-70">
                New entries are locked for your gateway. Ask the admin if it should be open.
              </p>
            </div>
          </div>
        ) : null}
        {sessionWarning && !success ? (
          <div className="mb-4 flex flex-wrap items-start justify-between gap-2 rounded-2xl border border-[#B45309]/40 bg-[#F4A629]/12 px-3.5 py-2.5 text-[11px] font-semibold text-[#FCE08B]">
            <span className="flex flex-wrap items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              <span>{sessionWarning}</span>
            </span>
            <Link to="/login" className="rounded-full border border-current/30 px-2.5 py-1 text-[10px] font-bold">
              Sign in
            </Link>
          </div>
        ) : null}
        {success ? (
          (() => {
            const pending = lastEntryId ? pendingRegistrations.find((p) => p.id === lastEntryId) : undefined
            const saving = pending ? /^saving/i.test(pending.message) : false
            const saved = !pending
            return (
              <div className="space-y-4 py-6 text-center">
                <div
                  className={cn(
                    'mx-auto grid h-16 w-16 place-items-center rounded-full',
                    saved ? 'bg-emerald-500/15' : 'bg-[#F4A629]/15',
                  )}
                >
                  {saved ? (
                    <CheckCircle2 className="h-9 w-9 text-emerald-400" />
                  ) : (
                    <AlertTriangle className="h-9 w-9 text-[#F4A629]" />
                  )}
                </div>
                <div className="space-y-1.5">
                  <h2 className="font-heading text-xl font-extrabold">
                    {saved
                      ? 'Registration saved & live'
                      : saving
                        ? 'Entry added - saving to the shared database'
                        : 'Entry added - not saved yet'}
                  </h2>
                  <p className="mx-auto max-w-md text-xs opacity-75 leading-relaxed">
                    {saved
                      ? 'The shared database has this entry, so it appears across Code Letters, Judge Sheet and Candidate Portal.'
                      : saving
                        ? 'This page says saved only when the database confirms it. Give it a moment.'
                        : pending?.message}
                  </p>
                </div>
                {!saved && !saving ? (
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      disabled={retryingSave}
                      onClick={async () => {
                        if (!lastEntryId) return
                        setRetryingSave(true)
                        await saveRegistrationNow(lastEntryId)
                        setRetryingSave(false)
                      }}
                      className={primaryButton}
                    >
                      <RefreshCw className={cn('h-4 w-4', retryingSave && 'animate-spin')} />
                      {retryingSave ? 'Saving...' : 'Retry save'}
                    </button>
                    <Link
                      to="/login"
                      className="inline-flex items-center gap-1.5 rounded-full border border-current/25 px-4 py-2 text-xs font-bold"
                    >
                      Sign in as the college
                    </Link>
                  </div>
                ) : null}
                <div>
                  <button
                    type="button"
                    onClick={() => {
                      setSuccess(false)
                      setLastEntryId(null)
                      setStep(1)
                    }}
                    className={primaryButton}
                  >
                    <Plus className="h-4 w-4" /> Register another entry
                  </button>
                </div>
              </div>
            )
          })()
        ) : (
          <>
            {step === 1 && (
              <div className="space-y-5">
                {stepTitle(1, 'Choose the competition', 'Pick a category, then the event. The rules below are exactly what your entry is checked against.')}

                <div className="flex flex-wrap gap-2">
                  {([
                    { id: 'all', label: `All (${events.length})` },
                    { id: 'junior', label: `Junior (${events.filter((e) => e.ageCategories.includes('junior')).length})` },
                    { id: 'senior', label: `Senior (${events.filter((e) => e.ageCategories.includes('senior')).length})` },
                    { id: 'general', label: `General (${events.filter((e) => e.ageCategories.includes('general')).length})` },
                  ] as const).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setCatTab(tab.id)
                        const first = events.find((ev) => tab.id === 'all' || ev.ageCategories.includes(tab.id))
                        if (first) {
                          setEventId(first.id)
                          setSelectedIds([])
                        }
                      }}
                      className={cn(
                        'rounded-full px-3.5 py-1.5 text-xs font-bold transition cursor-pointer',
                        catTab === tab.id
                          ? 'bg-[#F4A629] text-[#0D0D0D] shadow'
                          : light
                            ? 'border border-[#0D0D0D]/12 text-[#0D0D0D]/70 hover:bg-[#0D0D0D]/5'
                            : 'border border-white/15 text-[#F5F2EA]/70 hover:bg-white/5',
                      )}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className={cn(softCard, 'space-y-3 p-3.5')}>
                  <label className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.18em] opacity-60">
                    <ClipboardList className="h-3.5 w-3.5 text-[#F4A629]" /> Event
                  </label>
                  <CustomSelect
                    value={event.id}
                    onChange={(val) => {
                      setEventId(val)
                      setSelectedIds([])
                    }}
                    ariaLabel="Select competition"
                    options={filteredEvents.map((ev) => ({
                      value: ev.id,
                      label: `${ev.code} — ${ev.title}`,
                      badge: ev.participationType,
                      group: ev.ageCategories.includes('junior')
                        ? 'Junior (1–11)'
                        : ev.ageCategories.includes('senior')
                          ? 'Senior (12–21)'
                          : 'General (22–28)',
                    }))}
                  />
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-lg bg-[#F4A629]/15 px-2 py-1 font-mono text-[10px] font-bold text-[#F4A629]">
                      {event.code}
                    </span>
                    <span className="rounded-lg bg-current/10 px-2 py-1 text-[10px] font-semibold capitalize">
                      {event.participationType}
                    </span>
                    <span className="rounded-lg bg-current/10 px-2 py-1 text-[10px] font-semibold">
                      {event.minMembers === event.maxMembers
                        ? `${event.minMembers} member${event.minMembers === 1 ? '' : 's'}`
                        : `${event.minMembers}–${event.maxMembers} members`}
                    </span>
                    <span className="rounded-lg bg-current/10 px-2 py-1 text-[10px] font-semibold">
                      {event.durationMinutes} min
                    </span>
                  </div>
                </div>

                <div className={cn(softCard, 'overflow-hidden')}>
                  <div className="flex items-center gap-2 border-b border-current/10 px-4 py-3">
                    <ShieldCheck className="h-4 w-4 text-[#F4A629]" />
                    <p className="text-xs font-bold">Rules &amp; eligibility</p>
                  </div>
                  <dl className="divide-y divide-current/10 text-xs">
                    <div className="flex flex-col gap-0.5 px-4 py-2.5 sm:flex-row sm:gap-3">
                      <dt className="shrink-0 font-semibold opacity-65 sm:w-36">Required members</dt>
                      <dd>
                        {event.minMembers} to {event.maxMembers}
                      </dd>
                    </div>
                    <div className="flex flex-col gap-0.5 px-4 py-2.5 sm:flex-row sm:gap-3">
                      <dt className="shrink-0 font-semibold opacity-65 sm:w-36">College entry limit</dt>
                      <dd>1 entry per college per item</dd>
                    </div>
                    <div className="flex flex-col gap-0.5 px-4 py-2.5 sm:flex-row sm:gap-3">
                      <dt className="shrink-0 font-semibold opacity-65 sm:w-36">General rules</dt>
                      <dd>Max 4 Individual &amp; 3 Group items per student • Max 1 Hifz item per student</dd>
                    </div>
                    <div className="flex flex-col gap-0.5 px-4 py-2.5 sm:flex-row sm:gap-3">
                      <dt className="shrink-0 font-semibold opacity-65 sm:w-36">Item rules</dt>
                      <dd>{event.rules.join(' ')}</dd>
                    </div>
                  </dl>
                </div>

                {collegeAlreadyEntered && (
                  <div className="flex gap-3 rounded-2xl border border-[#E45231]/45 bg-[#E45231]/12 p-4">
                    <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#FF6B4A]" />
                    <div className="space-y-1">
                      <p className="text-xs font-black uppercase tracking-wider text-[#FF6B4A]">Already entered</p>
                      <p className="text-xs leading-relaxed text-[#FF6B4A]/90">
                        Your college has already submitted an entry for <strong>{event.title}</strong>. Only 1 entry
                        per college is allowed.
                      </p>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  disabled={collegeAlreadyEntered}
                  onClick={() => setStep(2)}
                  className={cn(primaryButton, collegeAlreadyEntered && 'cursor-not-allowed opacity-40')}
                >
                  Next: Select Participants <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-5">
                {stepTitle(
                  2,
                  'Select the participants',
                  `Choose ${
                    event.minMembers === event.maxMembers
                      ? event.minMembers
                      : `${event.minMembers}–${event.maxMembers}`
                  } from your roster. Each artist's quota is shown on their card.`,
                )}

                {event.participationType === 'group' && (
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-[0.18em] opacity-60">
                      Group / ensemble name
                    </label>
                    <input
                      type="text"
                      value={teamName}
                      onChange={(e) => setTeamName(e.target.value)}
                      placeholder="Group / Ensemble Name"
                      className="w-full rounded-2xl border border-current/20 bg-transparent px-3.5 py-2.5 text-sm"
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 gap-2 sm:max-h-72 sm:grid-cols-2 sm:overflow-y-auto">
                  {myRoster.map((p) => {
                    const checked = selectedIds.includes(p.id)
                    const quota = getStudentQuota(p.id)
                    const disabled = !checked && Boolean(quota.blockedReason)
                    return (
                      <button
                        key={p.id}
                        type="button"
                        disabled={disabled}
                        aria-pressed={checked}
                        onClick={() => toggleParticipant(p.id)}
                        className={cn(
                          'rounded-2xl border p-3 text-left text-xs transition',
                          checked
                            ? 'border-[#F4A629] bg-[#F4A629]/12 cursor-pointer'
                            : disabled
                              ? 'border-[#E45231]/30 bg-[#E45231]/5 opacity-60 cursor-not-allowed'
                              : light
                                ? 'border-[#0D0D0D]/12 hover:border-[#F4A629]/50 cursor-pointer'
                                : 'border-white/15 hover:border-[#F4A629]/50 cursor-pointer',
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate font-bold">{p.fullName}</p>
                            <p className="font-mono text-[10px] opacity-60">{p.chestNumber}</p>
                          </div>
                          <span
                            className={cn(
                              'mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border',
                              checked
                                ? 'border-[#F4A629] bg-[#F4A629] text-[#0D0D0D]'
                                : 'border-current/25 text-transparent',
                            )}
                          >
                            <Check className="h-3 w-3" />
                          </span>
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px] opacity-75">
                          <span className="rounded-md bg-current/10 px-1.5 py-0.5">Ind {quota.indCount}/4</span>
                          <span className="rounded-md bg-current/10 px-1.5 py-0.5">Grp {quota.grpCount}/3</span>
                          {quota.hasHifz && (
                            <span className="rounded-md bg-[#F4A629]/15 px-1.5 py-0.5 font-semibold text-[#F4A629]">
                              Hifz 1/1
                            </span>
                          )}
                        </div>
                        {quota.blockedReason && (
                          <p className="mt-1.5 flex items-center gap-1 text-[10px] font-semibold text-[#FF6B4A]">
                            <AlertTriangle className="h-3 w-3 shrink-0" /> {quota.blockedReason}
                          </p>
                        )}
                      </button>
                    )
                  })}
                  {myRoster.length === 0 && (
                    <div className={cn(softCard, 'col-span-full flex items-center gap-3 p-4 text-xs')}>
                      <Users className="h-4 w-4 shrink-0 text-[#F4A629]" />
                      <p className="opacity-75">
                        No artists on your roster yet. Add them from Participants Roster, then come back to register.
                      </p>
                    </div>
                  )}
                </div>

                <div className="flex flex-col-reverse gap-2 sm:flex-row">
                  <button type="button" onClick={() => setStep(1)} className={cn(secondaryButton, 'sm:w-40')}>
                    <ArrowLeft className="h-4 w-4" /> Back
                  </button>
                  <button
                    type="button"
                    disabled={selectedIds.length < event.minMembers || selectedIds.length > event.maxMembers}
                    onClick={() => setStep(3)}
                    className={cn(
                      primaryButton,
                      'sm:flex-1',
                      (selectedIds.length < event.minMembers || selectedIds.length > event.maxMembers) &&
                        'cursor-not-allowed opacity-40',
                    )}
                  >
                    Next: Review &amp; Submit ({selectedIds.length}/{event.maxMembers}) <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-5">
                {stepTitle(3, 'Review and submit', 'Check the entry below. Submitting sends it to the festival desk, where it is approved immediately.')}

                <div className={cn(softCard, 'overflow-hidden')}>
                  <div className="flex items-center gap-2 border-b border-current/10 px-4 py-3">
                    <ClipboardList className="h-4 w-4 text-[#F4A629]" />
                    <p className="text-xs font-bold">Entry summary</p>
                  </div>
                  <dl className="divide-y divide-current/10 text-xs">
                    <div className="flex items-start gap-3 px-4 py-2.5">
                      <dt className="w-28 shrink-0 font-semibold opacity-65">Event</dt>
                      <dd className="min-w-0">
                        <span className="font-mono text-[10px] font-bold text-[#F4A629]">{event.code}</span> {event.title}
                      </dd>
                    </div>
                    <div className="flex items-start gap-3 px-4 py-2.5">
                      <dt className="w-28 shrink-0 font-semibold opacity-65">Participants</dt>
                      <dd className="min-w-0 space-y-1">
                        {selectedIds.length === 0 ? (
                          <span className="opacity-70">None selected</span>
                        ) : (
                          selectedIds.map((id) => {
                            const p = myRoster.find((x) => x.id === id)
                            return (
                              <span key={id} className="block">
                                {p?.fullName ?? id}
                                {p?.chestNumber ? (
                                  <span className="ml-1 font-mono text-[10px] opacity-60">{p.chestNumber}</span>
                                ) : null}
                              </span>
                            )
                          })
                        )}
                        <span className="block text-[10px] opacity-55">
                          {selectedIds.length} of {event.maxMembers} allowed
                        </span>
                      </dd>
                    </div>
                    {teamName && (
                      <div className="flex items-start gap-3 px-4 py-2.5">
                        <dt className="w-28 shrink-0 font-semibold opacity-65">Team name</dt>
                        <dd className="min-w-0">{teamName}</dd>
                      </div>
                    )}
                  </dl>
                </div>

                {error && (
                  <div className="flex gap-3 rounded-2xl border border-[#E45231]/45 bg-[#E45231]/12 p-4">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#FF6B4A]" />
                    <p className="text-xs font-semibold text-[#FF6B4A]">{error}</p>
                  </div>
                )}

                <div className="flex flex-col-reverse gap-2 sm:flex-row">
                  <button type="button" onClick={() => setStep(2)} className={cn(secondaryButton, 'sm:w-40')}>
                    <ArrowLeft className="h-4 w-4" /> Back
                  </button>
                  <button
                    type="button"
                    disabled={entriesClosed}
                    onClick={handleSubmit}
                    className={cn(primaryButton, 'sm:flex-1', entriesClosed && 'cursor-not-allowed opacity-40')}
                  >
                    {entriesClosed ? (
                      <>
                        <Lock className="h-4 w-4" /> Registration closed
                      </>
                    ) : (
                      <>
                        Submit registration <CheckCircle2 className="h-4 w-4" />
                      </>
                    )}
                  </button>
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
  const participants = useFestStore((s) => s.participants)
  const colleges = useFestStore((s) => s.colleges)
  const registrationOpen = useFestStore((s) => s.registrationOpen)
  const registrationGateways = useFestStore((s) => s.registrationGateways)
  const participationLimits = useFestStore((s) => s.participationLimits)
  const leaderUpdateEntry = useFestStore((s) => s.leaderUpdateEntry)
  const leaderDeleteEntry = useFestStore((s) => s.leaderDeleteEntry)
  const showToast = useFestStore((s) => s.showToast)
  const college = colleges.find((c) => c.id === currentCollegeId)
  // This college's own gateway decides whether its entries can be changed, because each
  // gateway's registration closes on its own day.
  const myGateway = college ? collegeGateway(college) : ''
  // Until this browser knows the college, the window is not read at all: a missing
  // college must never lock a leader out of their own entries.
  const entriesOpen = !myGateway || gatewayRegistrationOpen({ registrationOpen, registrationGateways }, myGateway)
  useCollegePhotos([currentCollegeId])
  const myRegs = registrations.filter((r) => r.collegeId === currentCollegeId)
  // An entry the shared database has not accepted yet. It stays on this page, with the
  // reason and a retry, until it is saved or the leader removes it.
  const pendingRegistrations = useFestStore((s) => s.pendingRegistrations)
  const saveRegistrationNow = useFestStore((s) => s.saveRegistrationNow)
  const [retryingId, setRetryingId] = useState<string | null>(null)
  // One entry is being changed or removed at a time, so two dialogs can never fight
  // over the same row.
  const [editingId, setEditingId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const editingReg = editingId ? myRegs.find((r) => r.id === editingId) : undefined
  const deletingReg = deletingId ? myRegs.find((r) => r.id === deletingId) : undefined

  const confirmDelete = async () => {
    if (!deletingReg) return
    setDeleteError(null)
    setDeleting(true)
    const removed = await leaderDeleteEntry(deletingReg.id)
    setDeleting(false)
    if (!removed.ok) {
      setDeleteError(removed.error ?? 'The entry could not be removed.')
      return
    }
    setDeletingId(null)
    showToast('Entry removed')
  }

  const participantById = (id: string) => participants.find((p) => p.id === id)

  /**
   * An entry sits under the category its event is open to. A General event, or
   * a team that mixes age categories, belongs to General rather than being
   * dropped.
   */
  const categoryOf = (reg: Registration): 'senior' | 'junior' | 'general' => {
    const eventCats = events.find((e) => e.id === reg.eventId)?.ageCategories ?? []
    const hasSenior = eventCats.includes('senior')
    const hasJunior = eventCats.includes('junior')
    // The event decides when it is open to one age category only, or is a
    // General competition. Otherwise fall back to the artists on the entry.
    if (hasSenior && !hasJunior) return 'senior'
    if (hasJunior && !hasSenior) return 'junior'
    if (!hasSenior && !hasJunior) return 'general'
    const cats = reg.participantIds
      .map((id) => participantById(id)?.ageCategory)
      .filter((c): c is AgeCategory => Boolean(c))
    const unique = Array.from(new Set(cats))
    if (unique.length === 1 && (unique[0] === 'senior' || unique[0] === 'junior')) return unique[0]
    return 'general'
  }

  const groups = [
    { key: 'senior' as const, label: 'Senior', note: 'Senior category entries' },
    { key: 'junior' as const, label: 'Junior', note: 'Junior category entries' },
    { key: 'general' as const, label: 'General', note: 'Entries not tied to one age category' },
  ]

  const counts = groups.map((g) => ({ ...g, count: myRegs.filter((r) => categoryOf(r) === g.key).length }))

  // Tabs, one category on screen at a time. Start on the first category that
  // actually has entries, so a college with only Junior entries does not land
  // on an empty Senior tab.
  const [activeTab, setActiveTab] = useState<'senior' | 'junior' | 'general'>(
    () => counts.find((g) => g.count > 0)?.key ?? 'senior',
  )
  // Tapping an artist on an entry opens that student's own page, the same one the
  // Students tab opens. It only reads the store; nothing is written.
  const [openStudentId, setOpenStudentId] = useState<string | null>(null)
  const activeGroup = groups.find((g) => g.key === activeTab) ?? groups[0]
  const activeRegs = myRegs.filter((r) => categoryOf(r) === activeTab)

  /**
   * Entries export: one heading per category with that category's entries as a
   * real table under it, in the same house style as the schedule PDFs.
   */
  const exportEntriesPdf = (scope: 'active' | 'all') => {
    const printed = scope === 'all' ? groups : [activeGroup]
    const columns = [
      { label: 'Code', width: 40 },
      { label: 'Event', width: 168 },
      { label: 'Status', width: 56 },
      { label: 'Artists', width: 40 },
      { label: 'Participant', width: 90 },
      { label: 'Files', width: 105 },
    ]

    const sections: PdfTableSection[] = printed.map((group) => {
      const regs = myRegs.filter((r) => categoryOf(r) === group.key)
      return {
        heading: `${group.label.toUpperCase()} (${regs.length})`,
        emptyNote: 'No entries in this category.',
        columns,
        rows: regs.map((r) => {
          const ev = events.find((e) => e.id === r.eventId)
          const artists = r.participantIds.map(participantById).filter(Boolean)
          const submitter = artists.find((a) => a?.id === r.captainId) ?? artists[0]
          const others = artists.filter((a) => a?.id !== submitter?.id).length
          return [
            r.codeLetter,
            `${ev?.code ?? ''} ${ev?.title ?? 'Event removed'}`.trim(),
            r.status,
            String(artists.length),
            `${submitter?.fullName ?? 'artist record missing'}${others > 0 ? ` (+${others})` : ''}`,
            r.uploadedFiles.length > 0 ? r.uploadedFiles.join(', ') : 'None',
          ]
        }),
      }
    })

    const blob = buildTablePdf({
      title: 'THANAFUS 7.0 — Inter-College Art Fest 2026-27',
      subtitle:
        scope === 'all'
          ? `Entries — ${college?.name ?? 'College'} — all categories`
          : `Entries — ${college?.name ?? 'College'} — ${activeGroup.label}`,
      meta: `Generated ${new Date().toLocaleString()}`,
      sections,
    })
    const slug = scope === 'all' ? 'all-categories' : activeGroup.key
    downloadBlob(blob, `thanafus-entries-${slug}.pdf`)
  }

  if (openStudentId) {
    return (
      <div className="max-w-3xl">
        <StudentProfilePanel
          studentId={openStudentId}
          light={light}
          onBack={() => setOpenStudentId(null)}
          backLabel="Entries"
        />
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold">My Entries &amp; Document Status</h1>
          <p className="text-xs opacity-70 mt-1">
            {myRegs.length} entr{myRegs.length === 1 ? 'y' : 'ies'} ·{' '}
            {counts.map((g) => `${g.label} ${g.count}`).join(' · ')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => exportEntriesPdf('active')}
            className="inline-flex items-center gap-2 rounded-xl border border-current/25 px-4 py-2 text-xs font-semibold cursor-pointer"
          >
            <FileDown className="w-4 h-4" /> Export {activeGroup.label} (PDF)
          </button>
          <button
            type="button"
            onClick={() => exportEntriesPdf('all')}
            className="inline-flex items-center gap-2 rounded-xl bg-[#38BDF8] text-[#111015] px-4 py-2 text-xs font-semibold cursor-pointer"
          >
            <FileDown className="w-4 h-4" /> Export all (PDF)
          </button>
        </div>
      </div>

      <div
        className={cn(
          'flex items-start gap-2.5 rounded-2xl border px-3.5 py-3',
          entriesOpen
            ? light
              ? 'border-emerald-600/30 bg-emerald-600/5'
              : 'border-emerald-500/30 bg-emerald-500/10'
            : light
              ? 'border-[#B45309]/35 bg-[#B45309]/[0.06]'
              : 'border-[#F4A629]/40 bg-[#F4A629]/10',
        )}
      >
        {entriesOpen ? (
          <Pencil className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
        ) : (
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#F4A629]" />
        )}
        <div className="space-y-0.5">
          <p className="text-xs font-semibold">
            {entriesOpen
              ? `Registration is open for ${gatewayShort(myGateway)} — you can edit or delete your entries`
              : `Registration is closed for ${gatewayShort(myGateway)} — your entries are locked`}
          </p>
          <p className="text-[11px] opacity-70">
            {entriesOpen
              ? 'A wrong artist or captain can be fixed right here, without asking the admin. When this gateway’s window closes, entries lock.'
              : 'Only the admin can change an entry now. Tell them the event and what needs fixing.'}
          </p>
        </div>
      </div>

      {myRegs.length === 0 && (
        <div className="rounded-2xl border border-current/15 px-4 py-3 space-y-1">
          <p className="text-sm font-semibold">No entries yet.</p>
          <p className="text-xs opacity-70">
            Entries are saved to the shared database, so they show up on any phone or browser once you sign in.
          </p>
        </div>
      )}

      <div
        role="tablist"
        aria-label="Entry categories"
        className={cn(
          'flex w-full items-center gap-1 rounded-2xl border p-1 md:w-fit',
          light ? 'bg-[#F7F6F1] border-[#0D0D0D]/10' : 'bg-[#080F26] border-[#38BDF8]/15',
        )}
      >
        {counts.map((tab) => {
          const selected = tab.key === activeTab
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                'flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-semibold transition-colors cursor-pointer md:flex-none md:px-5',
                selected
                  ? 'bg-[#38BDF8] text-[#111015]'
                  : light
                    ? 'text-[#0D0D0D]/70 hover:bg-[#0D0D0D]/5'
                    : 'text-[#F5F2EA]/70 hover:bg-white/5',
              )}
            >
              <span>{tab.label}</span>
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.5 text-[10px] font-bold',
                  selected ? 'bg-[#111015]/15' : 'border border-current/25',
                )}
              >
                {tab.count}
              </span>
            </button>
          )
        })}
      </div>

      {myRegs.length > 0 && (
        <section className="space-y-3">
          <p className="text-[11px] opacity-60">{activeGroup.note}</p>
          {activeRegs.length === 0 && (
            <p className="text-sm opacity-70">No {activeGroup.label} entries yet.</p>
          )}
          {activeRegs.map((r) => {
              const ev = events.find((e) => e.id === r.eventId)
              const artists = r.participantIds.map((id) => participantById(id)).filter(Boolean)
              const submitter = artists.find((a) => a?.id === r.captainId) ?? artists[0]
              const others = artists.filter((a) => a?.id !== submitter?.id)
              return (
                <div
                  key={r.id}
                  className={cn(
                    'rounded-2xl border p-4 space-y-3',
                    light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#17161B] border-[#38BDF8]/18',
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-sm">{ev?.title ?? 'Event removed'}</p>
                      <p className="text-xs opacity-70">
                        {codeLabel(r.codeLetter)} • {r.participantIds.length} artist{r.participantIds.length === 1 ? '' : 's'}
                        {r.teamName ? ` • ${r.teamName}` : ''}
                      </p>
                    </div>
                    <StatusBadge
                      label={r.status}
                      variant={r.status === 'approved' ? 'green' : r.status === 'rejected' ? 'danger' : 'gold'}
                    />
                  </div>

                  {(() => {
                    const pending = pendingRegistrations.find((p) => p.id === r.id)
                    if (!pending) return null
                    return (
                      <div className="rounded-xl border border-[#E45231]/45 bg-[#E45231]/12 px-3 py-2.5 space-y-2">
                        <p className="text-[11px] font-black uppercase tracking-wide text-[#FF6B4A]">
                          Not saved to the shared database yet
                        </p>
                        <p className="text-[11px] leading-relaxed text-[#FF6B4A]/90">{pending.message}</p>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={retryingId === r.id}
                            onClick={async () => {
                              setRetryingId(r.id)
                              await saveRegistrationNow(r.id)
                              setRetryingId(null)
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E45231]/50 bg-[#E45231]/20 px-3 py-1.5 text-[11px] font-bold text-[#FF6B4A] disabled:opacity-60 cursor-pointer"
                          >
                            <RefreshCw className={cn('h-3 w-3', retryingId === r.id && 'animate-spin')} />
                            {retryingId === r.id ? 'Saving...' : 'Retry save'}
                          </button>
                          <Link
                            to="/login"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-current/25 px-3 py-1.5 text-[11px] font-bold"
                          >
                            Sign in as the college
                          </Link>
                        </div>
                      </div>
                    )
                  })()}

                  <div className="rounded-xl border border-current/15 px-3 py-2.5 space-y-1">
                    <p className="text-[10px] font-semibold uppercase tracking-wide opacity-55">Participant</p>
                    {submitter ? (
                      <button
                        type="button"
                        onClick={() => setOpenStudentId(submitter.id)}
                        aria-label={`Open ${submitter.fullName}`}
                        className="group flex w-full items-center gap-2 text-left cursor-pointer"
                      >
                        <StudentAvatar
                          name={submitter.fullName}
                          photoUrl={submitter.photoUrl}
                          className="h-7 w-7"
                          textClassName="text-[10px]"
                        />
                        <span className="min-w-0 text-sm font-semibold underline-offset-2 group-hover:underline">
                          {submitter.fullName}
                        </span>
                        <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-45" />
                      </button>
                    ) : (
                      <p className="text-sm font-semibold">Artist record missing</p>
                    )}
                    {submitter ? (
                      <p className="text-[11px] opacity-70">
                        {[
                          submitter.chestNumber ? `Chest ${submitter.chestNumber}` : '',
                          studentCategoryLabel(submitter.ageCategory),
                          submitter.phone || '',
                        ]
                          .filter(Boolean)
                          .join(' • ')}
                      </p>
                    ) : null}
                    {others.length > 0 ? (
                      <p className="flex flex-wrap items-center gap-x-1 gap-y-0.5 text-[11px] opacity-70">
                        <span className="opacity-80">With</span>
                        {others.map((o, i) =>
                          o ? (
                            <React.Fragment key={o.id}>
                              <button
                                type="button"
                                onClick={() => setOpenStudentId(o.id)}
                                aria-label={`Open ${o.fullName}`}
                                className="inline-flex items-center gap-1 font-semibold underline-offset-2 hover:underline cursor-pointer"
                              >
                                <StudentAvatar
                                  name={o.fullName}
                                  photoUrl={o.photoUrl}
                                  className="h-4 w-4"
                                  textClassName="text-[7px]"
                                />
                                {o.fullName}
                              </button>
                              {i < others.length - 1 ? <span className="opacity-60">,</span> : null}
                            </React.Fragment>
                          ) : null,
                        )}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-current/10 pt-2.5">
                    <p className="text-[11px] opacity-70">Files: {r.uploadedFiles.join(', ') || 'None uploaded'}</p>
                    {entriesOpen ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditingId(r.id)}
                          aria-label={`Edit the ${ev?.title ?? 'entry'} entry`}
                          className={cn(
                            'inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-bold cursor-pointer',
                            light ? 'border-[#0D0D0D]/15 hover:bg-[#0D0D0D]/5' : 'border-white/15 hover:bg-white/5',
                          )}
                        >
                          <Pencil className="h-3.5 w-3.5" /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteError(null)
                            setDeletingId(r.id)
                          }}
                          aria-label={`Delete the ${ev?.title ?? 'entry'} entry`}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E45231]/40 bg-[#E45231]/10 px-3 py-1.5 text-[11px] font-bold text-[#E45231] cursor-pointer hover:bg-[#E45231]/20"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Delete
                        </button>
                      </div>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-lg border border-current/20 px-2 py-1 text-[10px] font-semibold opacity-65">
                        <Lock className="h-3 w-3" /> Locked
                      </span>
                    )}
                  </div>
                </div>
              )
            })}
        </section>
      )}

      {editingReg && (
        <EditEntryModal
          open
          light={light}
          registration={editingReg}
          allowEventChange
          roster={participants.filter((p) => p.collegeId === currentCollegeId)}
          registrations={registrations}
          events={events}
          limits={participationLimits}
          onCancel={() => setEditingId(null)}
          onSave={async (patch) => {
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
          deleteError ??
          'Only this entry goes. Your students stay on the roster and every other entry is untouched.'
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
      <form onSubmit={handleSubmit} className={cn('rounded-2xl border p-5 space-y-3 max-w-2xl', light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#17161B] border-[#38BDF8]/18')}>
        <select value={eventId} onChange={(e) => setEventId(e.target.value)} className="w-full rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm">
          {events.map((ev) => <option key={ev.id} value={ev.id} className="text-black">{ev.code} — {ev.title}</option>)}
        </select>
        <input type="text" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Appeal subject" className="w-full rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm" />
        <textarea required rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe the issue..." className="w-full rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm" />
        <button type="submit" className="rounded-xl bg-[#38BDF8] text-[#111015] px-5 py-2 text-xs font-semibold cursor-pointer">Submit Appeal</button>
      </form>
      <div className="space-y-2">
        {appeals.map((a) => (
          <div key={a.id} className={cn('rounded-2xl border p-4 flex justify-between', light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#17161B] border-[#38BDF8]/18')}>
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
          <div key={c.id} className="rounded-2xl border border-[#38BDF8]/25 bg-[#17161B] text-[#F5F2EA] p-5 flex items-center justify-between">
            <div>
              <span className="text-[11px] font-mono text-[#38BDF8]">{c.verificationCode}</span>
              <h3 className="font-heading font-bold text-base mt-1">{c.recipientName}</h3>
              <p className="text-xs text-[#8E8E86]">{c.eventTitle} • {c.positionOrRole}</p>
            </div>
            <button type="button" onClick={() => showToast(`Simulated certificate download: ${c.verificationCode}`)} className="rounded-xl bg-[#38BDF8] text-[#111015] px-3 py-2 text-xs font-semibold cursor-pointer">
              Preview
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}

/**
 * The college's whole set of Gateway ID cards in one go: one click loads every
 * student's photo, lays the cards out front and back, and prints A3 sheets.
 */
export const LeaderIdCardsPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const participants = useFestStore((s) => s.participants)
  const colleges = useFestStore((s) => s.colleges)
  const registrations = useFestStore((s) => s.registrations)
  const events = useFestStore((s) => s.events)
  const currentCollegeId = useFestStore((s) => s.currentCollegeId)
  const college = colleges.find((c) => c.id === currentCollegeId)

  const myRoster = participants.filter((p) => p.collegeId === currentCollegeId)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-bold">ID Cards</h1>
        <p className="text-xs opacity-70 mt-1">
          {college?.name ?? 'Your college'} · {myRoster.length} student{myRoster.length === 1 ? '' : 's'}. Export the whole
          college as A3 sheets of front-and-back cards, or print one at a time.
        </p>
      </div>
      <div className={cn('rounded-2xl border p-5', light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#17161B] border-[#38BDF8]/18')}>
        <IdCardExport
          scopeLabel={college?.shortName ?? 'your college'}
          students={myRoster}
          colleges={colleges}
          registrations={registrations}
          events={events}
        />
      </div>
    </div>
  )
}
