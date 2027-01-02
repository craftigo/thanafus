import React, { useEffect, useMemo, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { motion } from 'motion/react'
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  BarChart3,
  AlertTriangle,
  ArrowUpRight,
  Building2,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  FileDown,
  Hash,
  KeyRound,
  Lock,
  Pencil,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  Share2,
  Sparkles,
  Trash2,
  Trophy,
  Unlock,
  Users,
} from 'lucide-react'
import { syncFestStateFromSupabase, useFestStore } from '@/store/useFestStore'
import { useCollegePhotos } from '@/lib/useCollegePhotos'
import { EditEntryModal } from '@/components/leader/EditEntryModal'
import { AGE_CATEGORY_LABELS } from '@/config/ageCategories'
import { buildCodeLetterRenumber, buildGatewayCodeLetterRenumber, codeLabel, codeSuffix, codeText } from '@/utils/participantCodes'
import { festCounts } from '@/utils/festCounts'
import {
  REGISTRATION_STATE_LABELS,
  collegeRegistrationProgressMap,
  gatewayRegistrationCounts,
  type CollegeRegistrationState,
} from '@/utils/registrationProgress'
import { adminSetCredentialResult, adminSetLeaderPasswordResult } from '@/lib/supabaseAuth'
import { PasswordResetPanel } from '@/components/admin/PasswordResetPanel'
import type { College, EventItem, EventSection, Participant, Registration } from '@/types'
import { SECTION_LABELS, SECTIONS, eventSection } from '@/utils/eventSection'
import { AnimatedNumber } from '@/components/ui/AnimatedNumber'
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable'
import { DeskStudentListButton } from '@/components/admin/DeskStudentListButton'
import { Modal } from '@/components/ui/Modal'
import { CustomSelect } from '@/components/ui/CustomSelect'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { cn } from '@/utils/cn'
import { GATEWAYS, collegeGateway, gatewayOrder, gatewayRegistrationOpen, gatewayShort } from '@/utils/gateways'
import { downloadCsvFile } from '@/utils/export'
import { buildTablePdf, downloadBlob, type PdfTableSection } from '@/utils/schedulePdf'
import { buildPrintFormsPdf, type PrintFormSheet } from '@/utils/printFormsPdf'
import { defaultVenueFor, venueOptions } from '@/lib/scheduleEngine'
import { printedChestFor } from '@/utils/participantCodes'
import { ConfirmDelete } from '@/components/ui/ConfirmDelete'

type EntryPerson = { id: string; fullName: string; chestNumber: string }

/**
 * A college's registration as one badge: nothing yet, some of the gateway's
 * programs entered, or all of them. The grid and the list share it so the two
 * never read differently.
 */
const RegistrationStateBadge: React.FC<{
  progress: { state: CollegeRegistrationState; filled: number; target: number }
}> = ({ progress }) => {
  if (progress.state === 'complete') {
    return (
      <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-400">
        <CheckCircle2 className="h-3 w-3" /> Registered
      </span>
    )
  }
  if (progress.state === 'started') {
    return (
      <span className="inline-flex items-center gap-1 rounded-lg bg-[#F4A629]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#F4A629]">
        <Clock className="h-3 w-3" /> Registration started
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-lg bg-[#E45231]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#FF6B4A]">
      <Clock className="h-3 w-3" /> Not registered
    </span>
  )
}

/**
 * Who is on an entry. The shared row carries a college's roster once that college has
 * opened its panel; an entry made before that carries its own copy of the names.
 */
function entryPerson(reg: Registration, pid: string, participants: Participant[]): EntryPerson | null {
  const roster = participants.find((p) => p.id === pid)
  if (roster) return { id: roster.id, fullName: roster.fullName, chestNumber: roster.chestNumber }
  const carried = reg.participants?.find((p) => p.id === pid)
  if (carried?.fullName) {
    return { id: carried.id, fullName: carried.fullName, chestNumber: carried.chestNumber ?? '' }
  }
  return null
}

/** Which of the three age groups a program belongs to. The event carries the answer;
 *  the title is the fallback for an event saved before age categories existed. A
 *  program with neither is filed under General, so that group is always usable. */
function eventCategoryGroup(ev?: EventItem): 'junior' | 'senior' | 'general' {
  const cats = (ev?.ageCategories ?? []).map((c) => String(c).toLowerCase())
  if (cats.some((c) => c === 'junior' || c === 'sub_junior' || c === 'kids')) return 'junior'
  if (cats.includes('senior')) return 'senior'
  if (cats.includes('general')) return 'general'
  const title = (ev?.title ?? '').toLowerCase()
  if (title.includes('junior')) return 'junior'
  if (title.includes('senior')) return 'senior'
  return 'general'
}

function studentInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'TH'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

/** A student's photo when the record carries one, initials otherwise. Used wherever a
 *  name is listed, so the same face follows the student through the whole panel. */
function PersonBadge({
  person,
  fallbackName,
  size = 'h-6 w-6',
}: {
  person?: Participant
  fallbackName?: string
  size?: string
}) {
  const name = person?.fullName || fallbackName || ''
  if (person?.photoUrl) {
    return (
      <img
        src={person.photoUrl}
        alt={name}
        className={cn(size, 'shrink-0 rounded-full object-cover ring-1 ring-current/15')}
      />
    )
  }
  return (
    <span
      className={cn(
        size,
        'grid shrink-0 place-items-center rounded-full bg-[#F4A629]/15 text-[9px] font-bold text-[#F4A629]',
      )}
      aria-hidden="true"
    >
      {studentInitials(name)}
    </span>
  )
}

export const AdminDashboardPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const colleges = useFestStore((s) => s.colleges)
  const participants = useFestStore((s) => s.participants)
  const events = useFestStore((s) => s.events)
  const registrations = useFestStore((s) => s.registrations)
  const schedule = useFestStore((s) => s.schedule)
  const appeals = useFestStore((s) => s.appeals)
  const passwordResetRequests = useFestStore((s) => s.passwordResetRequests)
  const loadPasswordResetRequests = useFestStore((s) => s.loadPasswordResetRequests)
  const getScheduleConflicts = useFestStore((s) => s.getScheduleConflicts)
  const showToast = useFestStore((s) => s.showToast)
  const conflicts = getScheduleConflicts()

  // The reset requests live in their own table, so the tile count needs them loaded.
  useEffect(() => {
    void loadPasswordResetRequests()
  }, [loadPasswordResetRequests])

  const [activeTab, setActiveTab] = useState<'overview' | 'operations' | 'insights'>('overview')
  const [syncing, setSyncing] = useState(false)

  const handleRefresh = async () => {
    setSyncing(true)
    try {
      await syncFestStateFromSupabase(true)
    } finally {
      setSyncing(false)
    }
  }

  // Every tile and header on this page reads these, so no two pages can disagree.
  const counts = useMemo(() => festCounts(participants, registrations), [participants, registrations])
  const pendingRegs = registrations.filter((r) => r.status === 'pending').length
  const pendingResets = passwordResetRequests.filter((r) => r.status === 'pending').length
  const publishedEvents = events.filter((e) => e.resultsPublished).length
  const approvedColleges = colleges.filter((c) => c.status === 'approved').length
  const stageCount = events.filter((e) => e.stageType === 'stage').length
  const offStageCount = events.filter((e) => e.stageType === 'off_stage').length

  const gatewayStats = useMemo(() => {
    const names = ['Gateway 1 · Azhiyur', 'Gateway 2 · Athinhal', 'Gateway 3 · Alakkode']
    const colors = ['#C9A7F5', '#6CD2F5', '#FCE08B']
    return names.map((name, idx) => {
      const gwColleges = colleges.filter((c) => collegeGateway(c) === name)
      const gwCollegeIds = new Set(gwColleges.map((c) => c.id))
      const gwEntries = registrations.filter((r) =>
        r.gateway ? r.gateway === name : gwCollegeIds.has(r.collegeId)
      ).length
      const gwParticipants = participants.filter((p) => gwCollegeIds.has(p.collegeId)).length
      return {
        short: `GW ${idx + 1}`,
        name,
        shortName: name.split(' · ')[1] || name,
        colleges: gwColleges.length,
        entries: gwEntries,
        participants: gwParticipants,
        color: colors[idx],
      }
    })
  }, [colleges, registrations, participants])

  const maxGatewayEntries = Math.max(1, ...gatewayStats.map((g) => g.entries))

  const lineChartData = useMemo(
    () => [
      { label: 'GW 1', entries: gatewayStats[0]?.entries ?? 0, colleges: gatewayStats[0]?.colleges ?? 0 },
      { label: 'GW 2', entries: gatewayStats[1]?.entries ?? 0, colleges: gatewayStats[1]?.colleges ?? 0 },
      { label: 'GW 3', entries: gatewayStats[2]?.entries ?? 0, colleges: gatewayStats[2]?.colleges ?? 0 },
      { label: 'Total', entries: registrations.length, colleges: colleges.length },
    ],
    [gatewayStats, registrations.length, colleges.length]
  )

  const juniorCount = events.filter((e) => e.ageCategories.includes('junior')).length
  const seniorCount = events.filter((e) => e.ageCategories.includes('senior')).length
  const generalCount = events.filter((e) => e.ageCategories.includes('general')).length
  const totalCat = Math.max(1, juniorCount + seniorCount + generalCount)
  const juniorPct = Math.round((juniorCount / totalCat) * 100)
  const seniorPct = Math.round((seniorCount / totalCat) * 100)
  const generalPct = Math.max(0, 100 - juniorPct - seniorPct)
  const publishedPct = events.length > 0 ? Math.round((publishedEvents / events.length) * 100) : 0

  // 7 capsule stacked bars for Stage vs Off-Stage across festival groups
  const capsuleBars = useMemo(() => {
    const labels = ['Jun', 'Sen', 'Gen', 'Stg', 'Off', 'Pub', 'All']
    const topVals = [
      events.filter((e) => e.ageCategories.includes('junior') && e.stageType === 'stage').length,
      events.filter((e) => e.ageCategories.includes('senior') && e.stageType === 'stage').length,
      events.filter((e) => e.ageCategories.includes('general') && e.stageType === 'stage').length,
      stageCount,
      0,
      publishedEvents,
      stageCount,
    ]
    const botVals = [
      events.filter((e) => e.ageCategories.includes('junior') && e.stageType === 'off_stage').length,
      events.filter((e) => e.ageCategories.includes('senior') && e.stageType === 'off_stage').length,
      events.filter((e) => e.ageCategories.includes('general') && e.stageType === 'off_stage').length,
      0,
      offStageCount,
      Math.max(0, events.length - publishedEvents),
      offStageCount,
    ]
    const maxSum = Math.max(1, ...labels.map((_, i) => topVals[i] + botVals[i]))
    return labels.map((label, i) => ({
      label,
      top: topVals[i],
      bot: botVals[i],
      topPct: Math.round((topVals[i] / maxSum) * 100),
      botPct: Math.round((botVals[i] / maxSum) * 100),
      highlight: i === 6 || i === 3,
    }))
  }, [events, stageCount, offStageCount, publishedEvents])

  // Compact December 2026 calendar highlighting live scheduled days
  const scheduledDays = useMemo(() => {
    const set = new Set<number>()
    schedule.forEach((s) => {
      if (s.date) {
        const d = Number(s.date.split('-')[2])
        if (d >= 1 && d <= 31) set.add(d)
      }
    })
    return set
  }, [schedule])

  const cardClass = cn(
    'rounded-3xl p-5 min-w-0',
    light ? 'tf-card-light' : 'tf-card-dark'
  )
  const mutedText = light ? 'text-[#66636b]' : 'text-zinc-400'
  const pillSurface = light
    ? 'bg-[#e3e0d9] border-[#1c1b1f]/[0.08]'
    : 'bg-[#1f1d24] border-white/[0.08]'

  const quickModules = [
    { label: 'Colleges', tag: 'Gateways', tagBg: '#C9A7F5', count: colleges.length, to: '/admin/colleges', icon: Building2 },
    { label: 'Registrations', tag: pendingRegs > 0 ? `${pendingRegs} pending` : 'Live', tagBg: '#FCE08B', count: registrations.length, to: '/admin/registrations', icon: ClipboardList },
    { label: 'Schedule', tag: conflicts.length > 0 ? `${conflicts.length} alert` : 'Clear', tagBg: '#7FE5A8', count: schedule.length, to: '/admin/schedule-manager', icon: Calendar },
    { label: 'Password Vault', tag: pendingResets > 0 ? `${pendingResets} req` : 'Locked', tagBg: '#6CD2F5', count: pendingResets, to: '/admin/passwords', icon: KeyRound },
  ]

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Top Bar with Centered Fitonist Pill Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-heading text-2xl font-bold tracking-tight">Overview</h1>
          <p className={cn('text-xs mt-0.5', mutedText)}>
            THANAFUS 7.0 • Co-ordination of Darussalam Islamic Colleges
          </p>
        </div>

        {/* Centered Pill Switcher (horizontally scrollable on small phones) */}
        <div
          className={cn(
            'inline-flex items-center gap-1 rounded-full border p-1 overflow-x-auto no-scrollbar max-w-full self-start sm:self-center',
            pillSurface
          )}
        >
          {([
            { id: 'overview', label: 'Overview' },
            { id: 'operations', label: 'Operations' },
            { id: 'insights', label: 'Insights' },
          ] as const).map((t) => {
            const active = activeTab === t.id
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={cn(
                  'relative px-4 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer',
                  active
                    ? light
                      ? 'text-[#1c1b1f]'
                      : 'text-[#131118]'
                    : mutedText
                )}
              >
                {active && (
                  <motion.span
                    layoutId="adminFitonistTab"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className={cn(
                      'absolute inset-0 rounded-full shadow-xs',
                      light ? 'bg-[#f8f6f2] border border-[#1c1b1f]/12' : 'bg-[#f4f3f6]'
                    )}
                  />
                )}
                <span className="relative z-10">{t.label}</span>
              </button>
            )
          })}
        </div>

        <div className="flex items-center gap-2 self-start sm:self-center">
          <button
            type="button"
            onClick={() => void handleRefresh()}
            disabled={syncing}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition cursor-pointer disabled:opacity-60',
              pillSurface
            )}
            title="Pull latest shared database data"
          >
            <RefreshCw className={cn('w-3.5 h-3.5', syncing && 'animate-spin')} />
            <span>{syncing ? 'Syncing' : 'Sync'}</span>
          </button>
          <button
            type="button"
            onClick={() => showToast('THANAFUS 7.0 live snapshot ready!')}
            className="inline-flex items-center gap-1.5 rounded-full tf-gradient-pill px-4 py-2 text-xs font-bold shadow-sm transition hover:brightness-105 cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Share</span>
          </button>
        </div>
      </div>

      {/* Actionable Alerts (only when real issues exist) */}
      {(conflicts.length > 0 || pendingResets > 0) && (
        <div className="flex flex-wrap gap-2.5">
          {conflicts.length > 0 && (
            <Link
              to="/admin/schedule-manager"
              className={cn(
                'flex-1 min-w-[240px] rounded-2xl border px-4 py-2.5 flex items-center justify-between gap-3 text-xs font-medium',
                light
                  ? 'border-rose-300/70 bg-rose-100/70 text-rose-900'
                  : 'border-rose-400/25 bg-rose-500/12 text-rose-200'
              )}
            >
              <span className="flex items-center gap-2">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                {conflicts.length} schedule conflict{conflicts.length > 1 ? 's' : ''}
              </span>
              <span className="font-bold shrink-0">Resolve →</span>
            </Link>
          )}
          {pendingResets > 0 && (
            <Link
              to="/admin/passwords"
              className={cn(
                'flex-1 min-w-[240px] rounded-2xl border px-4 py-2.5 flex items-center justify-between gap-3 text-xs font-medium',
                light
                  ? 'border-amber-400/60 bg-amber-100/80 text-amber-900'
                  : 'border-[#FCE08B]/30 bg-[#FCE08B]/10 text-[#FCE08B]'
              )}
            >
              <span className="flex items-center gap-2">
                <KeyRound className="w-3.5 h-3.5 shrink-0" />
                {pendingResets} password reset request{pendingResets > 1 ? 's' : ''}
              </span>
              <span className="font-bold shrink-0">Review →</span>
            </Link>
          )}
        </div>
      )}

      {activeTab === 'overview' && (
        <div className="space-y-4">
          {/* ── ROW 1: Fitonist 3-Column Bento Grid ── */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Left (5 cols): Dual Big Metrics + Glowing Lavender & Gold Curves */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className={cn(cardClass, 'lg:col-span-5 flex flex-col justify-between gap-4')}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold">Live Participation</span>
                <span className={cn('rounded-full border px-2.5 py-0.5 text-[10px] font-semibold', pillSurface)}>
                  Real-time
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-3xl sm:text-4xl font-bold tracking-tight tabular-nums">
                      <AnimatedNumber value={colleges.length} />
                    </span>
                    <span className="rounded-full bg-[#7FE5A8] text-[#112017] px-2 py-0.5 text-[10px] font-bold">
                      {approvedColleges} ok
                    </span>
                  </div>
                  <p className={cn('text-[11px] mt-1', mutedText)}>Affiliated colleges</p>
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-3xl sm:text-4xl font-bold tracking-tight tabular-nums">
                      <AnimatedNumber value={counts.entries} />
                    </span>
                    <span className="rounded-full bg-[#FCE08B] text-[#221b09] px-2 py-0.5 text-[10px] font-bold">
                      {pendingRegs} pend
                    </span>
                  </div>
                  <p className={cn('text-[11px] mt-1', mutedText)}>Active entries</p>
                </div>
              </div>

              <div className="h-44 sm:h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={lineChartData} margin={{ top: 10, right: 10, left: -24, bottom: 0 }}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke={light ? 'rgba(28,27,31,0.08)' : 'rgba(255,255,255,0.06)'}
                    />
                    <XAxis
                      dataKey="label"
                      stroke={light ? '#78757c' : '#71717a'}
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      stroke={light ? '#78757c' : '#71717a'}
                      fontSize={11}
                      tickLine={false}
                      axisLine={false}
                      allowDecimals={false}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: light ? '#f3f1ec' : '#211f27',
                        borderColor: light ? 'rgba(28,27,31,0.12)' : 'rgba(201,167,245,0.35)',
                        borderRadius: 16,
                        fontSize: 12,
                        color: light ? '#1c1b1f' : '#f4f3f6',
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="entries"
                      name="Entries"
                      stroke="#C9A7F5"
                      strokeWidth={2.5}
                      dot={{ r: 3.5, fill: '#C9A7F5', strokeWidth: 0 }}
                      activeDot={{ r: 6, fill: '#C9A7F5', stroke: '#f4f3f6', strokeWidth: 2 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="colleges"
                      name="Colleges"
                      stroke="#FCE08B"
                      strokeWidth={2.2}
                      dot={{ r: 3, fill: '#FCE08B', strokeWidth: 0 }}
                      activeDot={{ r: 5.5, fill: '#FCE08B', stroke: '#f4f3f6', strokeWidth: 2 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </motion.div>

            {/* Middle (3 cols): Compact Festival Calendar */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
              className={cn(cardClass, 'lg:col-span-3 flex flex-col justify-between gap-4')}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={cn('rounded-full border px-3 py-1 text-[11px] font-semibold', pillSurface)}>
                  Dec 2026
                </span>
                <Link
                  to="/admin/schedule-manager"
                  aria-label="Open Schedule Manager"
                  className={cn(
                    'w-8 h-8 rounded-full border flex items-center justify-center transition',
                    pillSurface,
                    'hover:border-[#C9A7F5]/60'
                  )}
                >
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="grid grid-cols-7 gap-1 text-center text-[11px]">
                {Array.from({ length: 28 }, (_, i) => i + 1).map((day) => {
                  const isFest = day >= 13 && day <= 19
                  const hasSlot = scheduledDays.has(day)
                  return (
                    <div
                      key={day}
                      className={cn(
                        'h-7 rounded-lg flex flex-col items-center justify-center font-medium tabular-nums transition',
                        isFest
                          ? 'bg-[#C9A7F5] text-[#171221] font-bold shadow-xs'
                          : light
                            ? 'text-[#555259] hover:bg-[#e3e0d9]'
                            : 'text-zinc-400 hover:bg-white/[0.06]'
                      )}
                    >
                      <span>{day}</span>
                      {hasSlot && !isFest && (
                        <span className="w-1 h-1 rounded-full bg-[#FCE08B] -mt-0.5" />
                      )}
                    </div>
                  )
                })}
              </div>

              <div
                className={cn(
                  'rounded-2xl border px-3.5 py-2.5 flex items-center justify-between gap-2',
                  light ? 'bg-[#e5e2dc] border-[#1c1b1f]/[0.08]' : 'bg-[#0e0d12]/70 border-white/[0.06]'
                )}
              >
                <div>
                  <div className="font-display text-2xl font-bold tabular-nums leading-none">
                    <AnimatedNumber value={counts.students} />
                  </div>
                  <p className={cn('text-[10px] mt-1', mutedText)}>Registered students</p>
                </div>
                <div className="w-9 h-9 rounded-full bg-[#C9A7F5]/18 flex items-center justify-center">
                  <BarChart3 className={cn('w-4 h-4', light ? 'text-[#6c4ed9]' : 'text-[#C9A7F5]')} />
                </div>
              </div>
            </motion.div>

            {/* Right (4 cols): Stacked Capsule Bars (Stage vs Off-Stage) */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
              className={cn(cardClass, 'lg:col-span-4 flex flex-col justify-between gap-4')}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold">Programs</span>
                <Link
                  to="/admin/events"
                  className={cn('rounded-full border px-3 py-1 text-[10px] font-semibold', pillSurface)}
                >
                  All Items
                </Link>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-display text-3xl sm:text-4xl font-bold tabular-nums">
                    <AnimatedNumber value={events.length} />
                  </div>
                  <p className={cn('text-[11px]', mutedText)}>Official programs</p>
                </div>
                <div className="flex items-center gap-2">
                  <div
                    className={cn(
                      'rounded-2xl px-3 py-2 border text-center min-w-[72px]',
                      light
                        ? 'bg-[#C9A7F5]/30 border-[#8f6ef5]/25'
                        : 'bg-gradient-to-br from-[#C9A7F5]/22 to-[#1f1d24] border-[#C9A7F5]/25'
                    )}
                  >
                    <div className="font-display text-base font-bold tabular-nums">{stageCount}</div>
                    <div className={cn('text-[10px]', mutedText)}>Stage</div>
                  </div>
                  <div
                    className={cn(
                      'rounded-2xl px-3 py-2 border text-center min-w-[72px]',
                      light
                        ? 'bg-[#FCE08B]/45 border-[#d9a62a]/30'
                        : 'bg-gradient-to-br from-[#FCE08B]/20 to-[#1f1d24] border-[#FCE08B]/25'
                    )}
                  >
                    <div className="font-display text-base font-bold tabular-nums">{offStageCount}</div>
                    <div className={cn('text-[10px]', mutedText)}>Off-Stage</div>
                  </div>
                </div>
              </div>

              {/* Hatched + Glowing Stacked Capsule Bars */}
              <div className="grid grid-cols-7 gap-2 items-end h-36 pt-2">
                {capsuleBars.map((bar, idx) => (
                  <div key={bar.label} className="flex flex-col items-center gap-1.5 h-full justify-end">
                    <div className="w-full flex-1 flex flex-col justify-end gap-1">
                      <motion.div
                        initial={{ height: 0 }}
                        animate={{ height: `${Math.max(18, bar.topPct)}%` }}
                        transition={{ duration: 0.6, delay: 0.12 + idx * 0.05, ease: [0.22, 1, 0.36, 1] }}
                        title={`${bar.label}: ${bar.top}`}
                        className={cn(
                          'w-full rounded-xl flex items-start justify-center pt-1 text-[9px] font-bold tabular-nums',
                          bar.highlight
                            ? 'bg-gradient-to-b from-[#C9A7F5] to-[#A58DF5] text-[#15111f]'
                            : light
                              ? 'bg-[#dcd9d2] text-[#454349]'
                              : 'bg-white/[0.1] text-zinc-300'
                        )}
                      >
                        {bar.highlight && bar.top > 0 ? bar.top : ''}
                      </motion.div>
                      <motion.div
                        initial={{ height: 0 }}
                        animate={{ height: `${Math.max(16, bar.botPct)}%` }}
                        transition={{ duration: 0.6, delay: 0.16 + idx * 0.05, ease: [0.22, 1, 0.36, 1] }}
                        title={`${bar.label}: ${bar.bot}`}
                        className={cn(
                          'w-full rounded-xl flex items-start justify-center pt-1 text-[9px] font-bold tabular-nums',
                          bar.highlight
                            ? 'bg-gradient-to-b from-[#FCE08B] to-[#F5C451] text-[#1f1907]'
                            : light
                              ? 'tf-hatched-light'
                              : 'tf-hatched-dark'
                        )}
                      >
                        {bar.highlight && bar.bot > 0 ? bar.bot : ''}
                      </motion.div>
                    </div>
                    <span className={cn('text-[10px] font-medium', mutedText)}>{bar.label}</span>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>

          {/* ── ROW 2: Fitonist 3-Column Bento Grid ── */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Left (4 cols): Quick Modules List */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.16 }}
              className={cn(cardClass, 'lg:col-span-4 space-y-3')}
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">Quick Access</h2>
                <Link to="/admin/code-letters" className={cn('text-[11px] font-semibold', light ? 'text-[#6c4ed9]' : 'text-[#C9A7F5]')}>
                  Code Letters →
                </Link>
              </div>
              <div className="space-y-2">
                {quickModules.map((mod) => {
                  const Icon = mod.icon
                  return (
                    <Link
                      key={mod.to}
                      to={mod.to}
                      className={cn(
                        'flex items-center justify-between gap-3 rounded-2xl border p-2.5 transition group',
                        light
                          ? 'bg-[#e7e4dc]/80 border-[#1c1b1f]/[0.07] hover:border-[#8f6ef5]/40'
                          : 'bg-white/[0.03] border-white/[0.06] hover:border-[#C9A7F5]/35 hover:bg-white/[0.05]'
                      )}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                          style={{ backgroundColor: `${mod.tagBg}2e` }}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold truncate">{mod.label}</p>
                          <span
                            className="inline-block mt-0.5 rounded-full px-2 py-0.5 text-[10px] font-bold text-[#141219]"
                            style={{ backgroundColor: mod.tagBg }}
                          >
                            {mod.tag}
                          </span>
                        </div>
                      </div>
                      <span
                        className={cn(
                          'rounded-xl px-2.5 py-1.5 text-xs font-bold tabular-nums shrink-0',
                          light ? 'bg-[#dedbd3] text-[#1c1b1f]' : 'bg-white/[0.06] text-zinc-100'
                        )}
                      >
                        {mod.count}
                      </span>
                    </Link>
                  )
                })}
              </div>
            </motion.div>

            {/* Middle (3 cols): Overlapping Pastel Bubbles (Category Mix) */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.2 }}
              className={cn(cardClass, 'lg:col-span-3 flex flex-col justify-between gap-2')}
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">Categories</h2>
                <Link
                  to="/admin/results"
                  className={cn('w-7 h-7 rounded-full border flex items-center justify-center', pillSurface)}
                  aria-label="Open Results"
                >
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="relative mx-auto w-56 h-52 select-none">
                {/* Junior — Large Lavender Circle */}
                <motion.div
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: 0.24, type: 'spring', stiffness: 260, damping: 20 }}
                  className="absolute left-2 top-10 w-32 h-32 rounded-full bg-gradient-to-br from-[#C9A7F5] to-[#A78BFA] text-[#171221] flex flex-col items-center justify-center shadow-lg"
                >
                  <span className="font-display text-2xl font-extrabold tabular-nums">{juniorPct}%</span>
                  <span className="text-[10px] font-bold opacity-80">Junior ({juniorCount})</span>
                </motion.div>

                {/* Senior — Sky Blue Circle */}
                <motion.div
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: 0.3, type: 'spring', stiffness: 260, damping: 20 }}
                  className="absolute left-16 top-1 w-24 h-24 rounded-full bg-gradient-to-br from-[#6CD2F5] to-[#3BA8F0] text-[#091c26] flex flex-col items-center justify-center shadow-lg"
                >
                  <span className="font-display text-xl font-extrabold tabular-nums">{seniorPct}%</span>
                  <span className="text-[10px] font-bold opacity-80">Senior ({seniorCount})</span>
                </motion.div>

                {/* General — Warm Butter-Gold Circle */}
                <motion.div
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: 0.36, type: 'spring', stiffness: 260, damping: 20 }}
                  className="absolute right-2 bottom-2 w-28 h-28 rounded-full bg-gradient-to-br from-[#FCE08B] to-[#F5C451] text-[#211a08] flex flex-col items-center justify-center shadow-lg"
                >
                  <span className="font-display text-xl font-extrabold tabular-nums">{generalPct}%</span>
                  <span className="text-[10px] font-bold opacity-80">General ({generalCount})</span>
                </motion.div>

                {/* Published — Small Mint Pill */}
                <motion.div
                  initial={{ scale: 0, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: 0.42, type: 'spring', stiffness: 300, damping: 20 }}
                  className="absolute right-1 top-10 w-12 h-12 rounded-full bg-[#7FE5A8] text-[#0e2016] flex flex-col items-center justify-center shadow-md"
                >
                  <span className="font-display text-[11px] font-extrabold tabular-nums">{publishedPct}%</span>
                  <span className="text-[7px] font-bold uppercase">Pub</span>
                </motion.div>
              </div>
            </motion.div>

            {/* Right (5 cols): Gateway Breakdown with Large Headline */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.24 }}
              className={cn(cardClass, 'lg:col-span-5 flex flex-col justify-between gap-4')}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-display text-3xl sm:text-4xl font-bold tracking-tight tabular-nums">
                    <AnimatedNumber value={publishedEvents} />
                    <span className={cn('text-lg font-medium', mutedText)}> / {events.length}</span>
                  </div>
                  <p className={cn('text-xs mt-0.5', mutedText)}>Published results across all 3 gateways</p>
                </div>
                <Link
                  to="/leaderboard"
                  className={cn('w-9 h-9 rounded-full border flex items-center justify-center shrink-0 transition hover:border-[#C9A7F5]/60', pillSurface)}
                  aria-label="Open Leaderboard"
                >
                  <ArrowUpRight className="w-4 h-4" />
                </Link>
              </div>

              <div className="space-y-3">
                {gatewayStats.map((g, i) => {
                  const pct = g.entries > 0 ? Math.max(6, Math.round((g.entries / maxGatewayEntries) * 100)) : 4
                  return (
                    <div key={g.name} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs gap-2">
                        <span className="flex items-center gap-2 font-semibold min-w-0 truncate">
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: g.color }} />
                          <span className="truncate">{g.name}</span>
                        </span>
                        <span className={cn('text-[11px] tabular-nums shrink-0', mutedText)}>
                          {g.colleges} col • <strong className={light ? 'text-[#1c1b1f]' : 'text-[#f4f3f6]'}>{g.entries}</strong> ent
                        </span>
                      </div>
                      <div className={cn('h-2.5 rounded-full overflow-hidden', light ? 'bg-[#dedbd3]' : 'bg-white/[0.06]')}>
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${pct}%` }}
                          transition={{ duration: 0.7, delay: 0.28 + i * 0.08, ease: [0.22, 1, 0.36, 1] }}
                          className="h-full rounded-full"
                          style={{ backgroundColor: g.color }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-current/10 text-[11px]">
                <span className={mutedText}>
                  <strong className={light ? 'text-[#1c1b1f]' : 'text-white'}>{appeals.length}</strong> appeals •{' '}
                  <strong className={light ? 'text-[#1c1b1f]' : 'text-white'}>{conflicts.length}</strong> conflicts
                </span>
                <Link to="/admin/results" className={cn('font-semibold hover:underline', light ? 'text-[#6c4ed9]' : 'text-[#C9A7F5]')}>
                  Manage Results →
                </Link>
              </div>
            </motion.div>
          </div>
        </div>
      )}

      {activeTab === 'operations' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            { title: 'Manage Colleges', desc: `${colleges.length} campuses across 3 gateways`, to: '/admin/colleges', icon: Building2, color: '#C9A7F5' },
            { title: 'Registrations', desc: `${registrations.length} total entries (${pendingRegs} pending)`, to: '/admin/registrations', icon: ClipboardList, color: '#FCE08B' },
            { title: 'Schedule Manager', desc: `${schedule.length} slots • ${conflicts.length} conflicts`, to: '/admin/schedule-manager', icon: Calendar, color: '#7FE5A8' },
            { title: 'Code Letters', desc: 'Shuffle & assign anonymous letters', to: '/admin/code-letters', icon: QrCode, color: '#6CD2F5' },
            { title: 'Scoring & Results', desc: `${publishedEvents} of ${events.length} published`, to: '/admin/results', icon: Trophy, color: '#C9A7F5' },
            { title: 'Password Vault', desc: `${pendingResets} reset requests waiting`, to: '/admin/passwords', icon: KeyRound, color: '#FCE08B' },
          ].map((item) => {
            const Icon = item.icon
            return (
              <Link key={item.to} to={item.to} className={cn(cardClass, 'flex flex-col justify-between gap-4 group')}>
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-2xl flex items-center justify-center" style={{ backgroundColor: `${item.color}2e` }}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <ArrowUpRight className="w-4 h-4 opacity-40 group-hover:opacity-100 transition" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold">{item.title}</h3>
                  <p className={cn('text-xs mt-1', mutedText)}>{item.desc}</p>
                </div>
              </Link>
            )
          })}
        </div>
      )}

      {activeTab === 'insights' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {gatewayStats.map((g) => (
            <div key={g.name} className={cn(cardClass, 'space-y-2')}>
              <span className="inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold text-[#141219]" style={{ backgroundColor: g.color }}>
                {g.shortName}
              </span>
              <div className="font-display text-3xl font-bold tabular-nums">{g.colleges} Colleges</div>
              <p className={cn('text-xs tabular-nums', mutedText)}>
                {g.participants} participants • {g.entries} entries
              </p>
            </div>
          ))}
          <div className={cn(cardClass, 'md:col-span-3 flex flex-wrap items-center justify-between gap-4')}>
            <div>
              <h3 className="text-sm font-semibold">Deep Analytics &amp; Reports</h3>
              <p className={cn('text-xs mt-0.5', mutedText)}>
                View full charts, appeals ({appeals.length}), and export PDF/CSV reports.
              </p>
            </div>
            <Link to="/admin/intelligence" className="rounded-full tf-gradient-pill px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" /> Open Intelligence Hub
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}

export const AdminCollegesPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const colleges = useFestStore((s) => s.colleges)
  const updateCollegeStatus = useFestStore((s) => s.updateCollegeStatus)
  const addCollege = useFestStore((s) => s.addCollege)
  const updateCollege = useFestStore((s) => s.updateCollege)
  const deleteCollege = useFestStore((s) => s.deleteCollege)
  const extendCollegeDeadline = useFestStore((s) => s.extendCollegeDeadline)
  const [showAdd, setShowAdd] = React.useState(false)
  const [editingCollegeId, setEditingCollegeId] = React.useState<string | null>(null)
  // A save that the database refused must never look like a save that worked.
  const [saveError, setSaveError] = React.useState<string | null>(null)
  const [saving, setSaving] = React.useState(false)
  const showToast = useFestStore((s) => s.showToast)
  const [name, setName] = React.useState('')
  const [shortName, setShortName] = React.useState('')
  const [city, setCity] = React.useState('')
  const [district, setDistrict] = React.useState('')
  const [leaderName, setLeaderName] = React.useState('')
  const [username, setUsername] = React.useState('')
  const [password, setPassword] = React.useState('')

  const gateways = useMemo(
    () =>
      Array.from(new Set([...GATEWAYS, ...colleges.map((c) => collegeGateway(c))])).filter((gw) =>
        colleges.some((c) => collegeGateway(c) === gw)
      ),
    [colleges]
  )
  const [selectedGateway, setSelectedGateway] = React.useState(() => gateways[0] ?? 'Gateway 1 · Azhiyur')
  const activeGateway = gateways.includes(selectedGateway) ? selectedGateway : (gateways[0] ?? '')
  const gatewayColleges = useMemo(
    () => colleges.filter((c) => !activeGateway || collegeGateway(c) === activeGateway),
    [colleges, activeGateway]
  )

  const columns: DataTableColumn<College>[] = [
    { accessorKey: 'code', header: 'Code' },
    { accessorKey: 'name', header: 'College Name' },
    { accessorKey: 'city', header: 'City' },
    { accessorKey: 'leaderName', header: 'Leader' },
    { accessorKey: 'totalPoints', header: 'Points' },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: (row) => (
        <StatusBadge
          label={row.status}
          variant={row.status === 'approved' ? 'green' : row.status === 'pending' ? 'gold' : 'danger'}
        />
      ),
    },
    {
      id: 'actions',
      header: 'Control',
      cell: (row) => (
        <div className="flex flex-wrap gap-1.5">
          {row.status !== 'approved' && (
            <button
              type="button"
              onClick={() => updateCollegeStatus(row.id, 'approved')}
              className="rounded-lg bg-emerald-500/20 text-emerald-400 px-2.5 py-1 text-xs cursor-pointer"
            >
              Approve
            </button>
          )}
          {row.status !== 'suspended' && (
            <button
              type="button"
              onClick={() => updateCollegeStatus(row.id, 'suspended')}
              className="rounded-lg bg-amber-500/20 text-amber-300 px-2.5 py-1 text-xs cursor-pointer"
            >
              Suspend
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setEditingCollegeId(row.id)
              setName(row.name)
              setShortName(row.shortName)
              setCity(row.city)
              setDistrict(row.district)
              setLeaderName(row.leaderName)
              setUsername(row.username || '')
              setPassword(row.password || '')
              setShowAdd(true)
            }}
            className="rounded-lg bg-[#1D9FD8]/20 text-[#38BDF8] px-2 py-1 text-xs inline-flex items-center gap-1 cursor-pointer"
            aria-label={`Edit ${row.name}`}
          >
            <Pencil className="w-3 h-3" /> Edit
          </button>
          <button
            type="button"
            onClick={() => deleteCollege(row.id)}
            className="rounded-lg bg-rose-500/20 text-rose-400 px-2 py-1 text-xs inline-flex items-center gap-1 cursor-pointer"
            aria-label={`Delete ${row.name}`}
          >
            <Trash2 className="w-3 h-3" /> Delete
          </button>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold">
            College Management ({gatewayColleges.length} Campuses)
          </h1>
          <p className="text-xs opacity-70 mt-1">
            Showing {activeGateway || 'Gateway'} • Add, approve, suspend, or extend deadlines for affiliated colleges.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingCollegeId(null)
            setName('')
            setShortName('')
            setCity('')
            setDistrict(activeGateway || 'Gateway 1 · Azhiyur')
            setLeaderName('')
            setUsername('')
            setPassword('')
            setShowAdd((v) => !v)
          }}
          className="rounded-xl bg-[#38BDF8] text-[#111015] border-2 border-[#0D0D0D] px-4 py-2 text-xs font-mono font-bold uppercase cursor-pointer"
        >
          {showAdd ? 'Close Form' : '+ Add College'}
        </button>
      </div>

      <PasswordResetPanel light={light} compact />

      <div className="flex flex-wrap gap-2">
        {gateways.map((gw) => (
          <button
            key={gw}
            type="button"
            onClick={() => setSelectedGateway(gw)}
            className={cn(
              'px-4 py-2 rounded-full text-xs font-bold cursor-pointer transition',
              activeGateway === gw
                ? 'bg-[#38BDF8] text-[#111015]'
                : light
                  ? 'border border-[#0D0D0D]/20 bg-white text-[#0D0D0D] hover:bg-slate-100'
                  : 'border border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
            )}
          >
            {gw} ({colleges.filter((c) => collegeGateway(c) === gw).length})
          </button>
        ))}
      </div>

      {showAdd && (
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            if (!name.trim() || saving) return
            if (editingCollegeId) {
              const id = editingCollegeId
              const wantedPassword = password.trim()
              const wantedUsername = username.trim().toUpperCase()
              setSaveError(null)
              setSaving(true)
              // The database is written first. If it refuses, the form stays open and says
              // why, and the college list is not updated, so nothing claims a save that
              // did not happen.
              let problem: string | null = null
              if (wantedPassword) {
                const result = await adminSetLeaderPasswordResult(id, wantedPassword)
                if (!result.ok) problem = result.error ?? 'The password could not be saved.'
              } else if (wantedUsername) {
                const result = await adminSetCredentialResult(id, wantedUsername, '')
                if (!result.ok) problem = result.error ?? 'The username could not be saved.'
              }
              setSaving(false)
              if (problem) {
                setSaveError(problem)
                showToast(`Not saved: ${problem}`)
                return
              }
              updateCollege(id, {
                name: name.trim(),
                shortName: shortName.trim() || name.slice(0, 10),
                city: city.trim() || 'Kozhikode',
                district: district.trim() || 'Gateway 1 · Azhiyur',
                leaderName: leaderName.trim(),
                ...(wantedUsername ? { username: wantedUsername } : {}),
              })
              if (wantedPassword) {
                showToast(`Saved. ${wantedUsername || id} can sign in with the new password now.`)
              }
              setEditingCollegeId(null)
            } else {
              const created = addCollege({
                name: name.trim(),
                shortName: shortName.trim() || name.slice(0, 10),
                city: city.trim() || 'Kozhikode',
                district: district.trim() || activeGateway || 'Gateway 1 · Azhiyur',
                principal: '',
                leaderName: leaderName.trim(),
              })
              // The password goes through the same function the edit form uses, so the
              // credentials row and the auth user are written together. A new college
              // never changes anyone else's password.
              const wantedPassword = password.trim()
              if (wantedPassword) {
                setSaving(true)
                const result = await adminSetLeaderPasswordResult(created.id, wantedPassword)
                setSaving(false)
                if (!result.ok) {
                  const problem = result.error ?? 'the database refused it.'
                  setSaveError(
                    `${created.name} was added to ${created.district}, but its password was not set: ${problem} Set it from Edit.`,
                  )
                  showToast(`College added. Password not set - set it from Edit.`)
                } else {
                  showToast(`Added ${created.name} to ${created.district}. ${created.code} can sign in with that password.`)
                }
              }
            }
            setName('')
            setShortName('')
            setCity('')
            setDistrict('')
            setLeaderName('')
            setUsername('')
            setPassword('')
            setShowAdd(false)
          }}
          className={cn('rounded-xl border-2 p-4 grid grid-cols-1 sm:grid-cols-4 gap-3', light ? 'bg-white border-[#0D0D0D]' : 'bg-[#17161B] border-[#2E2E2B]')}
        >
          <input type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="College Full Name" className="sm:col-span-2 rounded-lg border border-current/20 bg-transparent px-3 py-2 text-xs" />
          <input type="text" value={shortName} onChange={(e) => setShortName(e.target.value)} placeholder="Short Name" className="rounded-lg border border-current/20 bg-transparent px-3 py-2 text-xs" />
          <input type="text" value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" className="rounded-lg border border-current/20 bg-transparent px-3 py-2 text-xs" />
          <CustomSelect
            value={district || activeGateway || GATEWAYS[0]}
            onChange={setDistrict}
            options={GATEWAYS.map((g) => ({ value: g, label: g }))}
            ariaLabel="Gateway"
            className="rounded-lg border border-current/20 px-3 py-2 text-xs"
          />
          {editingCollegeId ? (
            <>
              <input type="text" value={username} onChange={(e) => setUsername(e.target.value.toUpperCase())} placeholder="Username (DSAHFZ...)" className="rounded-lg border border-current/20 bg-transparent px-3 py-2 text-xs font-mono" />
              <input type="text" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="New password" className="rounded-lg border border-current/20 bg-transparent px-3 py-2 text-xs font-mono" />
            </>
          ) : (
            <input type="text" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password for this college (optional)" className="rounded-lg border border-current/20 bg-transparent px-3 py-2 text-xs font-mono" />
          )}
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-[#2E4DFF] text-white px-4 py-2 text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            {saving ? 'Saving…' : editingCollegeId ? 'Update College' : 'Save College'}
          </button>
          {saveError && (
            <p className="sm:col-span-4 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-500">
              Nothing was saved. {saveError}
            </p>
          )}
        </form>
      )}

      <div className="flex items-center gap-2 text-xs">
        <span className="opacity-70">Quick Deadline Extension:</span>
        <button type="button" disabled={!gatewayColleges[0]} onClick={() => gatewayColleges[0] && extendCollegeDeadline(gatewayColleges[0].id, '2026-12-22')} className="rounded-lg border border-current/20 px-3 py-1 cursor-pointer disabled:opacity-40">
          Extend {gatewayColleges[0]?.shortName ?? 'College'} to Dec 22
        </button>
      </div>

      <DataTable
        data={gatewayColleges}
        columns={columns}
        searchPlaceholder={`Search ${gatewayColleges.length} colleges in ${activeGateway}...`}
        light={light}
      />
    </div>
  )
}

export const AdminEventsPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const events = useFestStore((s) => s.events)
  const addEvent = useFestStore((s) => s.addEvent)
  const updateEvent = useFestStore((s) => s.updateEvent)
  const deleteEvent = useFestStore((s) => s.deleteEvent)
  const programs = useFestStore((s) => s.programs)
  const updateProgram = useFestStore((s) => s.updateProgram)

  const [section, setSection] = useState<EventSection>('hifz')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formSection, setFormSection] = useState<EventSection>('hifz')
  const [code, setCode] = useState('')
  const [title, setTitle] = useState('')
  const [participationType, setParticipationType] = useState<'individual' | 'group'>('individual')
  const [stageType, setStageType] = useState<'stage' | 'off_stage'>('stage')
  const [durationMinutes, setDurationMinutes] = useState(10)
  const [minutesPerContestant, setMinutesPerContestant] = useState(2)

  const inSection = (each: EventSection) => events.filter((ev) => eventSection(ev) === each)

  /** What the Export button writes: one row per item on the tab he is looking at. */
  const exportItems = () => {
    const rows = events.filter((ev) => eventSection(ev) === section)
    const header = [
      'Code',
      'Program',
      'Section',
      'Category',
      'Stage type',
      'Participation',
      'Members',
      'Max per college',
      'Minutes',
      'Status',
      'Results',
      '1st',
      '2nd',
      '3rd',
    ]
    const cell = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`
    const lines = [
      header.map(cell).join(','),
      ...rows.map((ev) =>
        [
          ev.code,
          ev.title,
          SECTION_LABELS[eventSection(ev)],
          ev.category,
          ev.stageType === 'stage' ? 'Stage' : 'Off-stage',
          ev.participationType,
          `${ev.minMembers}-${ev.maxMembers}`,
          ev.maxEntriesPerCollege,
          ev.durationMinutes,
          ev.resultsPublished ? 'Published' : ev.status.replace('_', ' '),
          ev.resultsPublished ? 'Published' : 'Pending',
          ev.pointsConfig.first,
          ev.pointsConfig.second,
          ev.pointsConfig.third,
        ]
          .map(cell)
          .join(','),
      ),
    ]
    // The BOM keeps Excel from mangling the dash in titles like "Hifz — 10 Juz".
    const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `thanafus-${section}-items.csv`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  const openCreate = () => {
    setEditingId(null)
    setFormSection(section)
    setCode(`TF-${String(events.length + 1).padStart(2, '0')}`)
    setTitle('')
    setParticipationType('individual')
    setStageType('stage')
    setDurationMinutes(10)
    setMinutesPerContestant(2)
    setModalOpen(true)
  }

  const openEdit = (ev: EventItem) => {
    setEditingId(ev.id)
    setFormSection(eventSection(ev))
    setCode(ev.code)
    setTitle(ev.title)
    setParticipationType(ev.participationType === 'group' ? 'group' : 'individual')
    setStageType(ev.stageType)
    setDurationMinutes(ev.durationMinutes)
    setMinutesPerContestant(ev.minutesPerContestant ?? ev.durationMinutes ?? 2)
    setModalOpen(true)
  }

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    if (editingId) {
      updateEvent(editingId, {
        code: code.trim(),
        title: title.trim(),
        section: formSection,
        category: formSection,
        participationType,
        stageType,
        durationMinutes: Number(durationMinutes) || 10,
        minutesPerContestant: Math.max(1, Number(minutesPerContestant) || 2),
      })
      // The programs that came from this item run on this number, so push it to them.
      const perContestant = Math.max(1, Number(minutesPerContestant) || 2)
      for (const program of programs) {
        if (program.eventId === editingId) {
          updateProgram(program.id, { minutesPerContestant: perContestant })
        }
      }
    } else {
      addEvent({
        code: code.trim() || `TF-${events.length + 1}`,
        title: title.trim(),
        category: formSection,
        section: formSection,
        minutesPerContestant: Math.max(1, Number(minutesPerContestant) || 2),
        stageType,
        participationType,
        ageCategories: ['junior'],
        genderRestriction: 'any',
        minMembers: 1,
        maxMembers: participationType === 'group' ? 7 : 1,
        maxEntriesPerCollege: 1,
        durationMinutes: Number(durationMinutes) || 10,
        status: 'upcoming',
        resultsPublished: false,
        anonymousJudging: true,
        fileRequirements: [],
        rules: ['Follow official THANAFUS 7.0 rules.'],
        criteria: [{ id: 'cr-1', name: 'Performance', maxScore: 100 }],
        pointsConfig:
          participationType === 'group'
            ? { first: 10, second: 5, third: 3, gradeA: 5, gradeB: 3, participation: 1 }
            : { first: 5, second: 3, third: 1, gradeA: 5, gradeB: 3, participation: 1 },
        venueId: 'ven-1',
        day: 1,
        timeSlot: '09:30 AM',
        assignedJudgeIds: ['jdg-1'],
      })
    }
    setModalOpen(false)
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold">Event &amp; Item Configuration</h1>
          <p className="text-xs opacity-70 mt-1">Add, edit, or delete programs, stage types, and scoring limits.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={exportItems}
            aria-label={`Export ${SECTION_LABELS[section]} items`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-current/25 px-4 py-2 text-xs font-bold cursor-pointer"
          >
            <Download className="w-4 h-4" /> Export {SECTION_LABELS[section]}
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#38BDF8] text-[#111015] px-4 py-2 text-xs font-bold cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add Program
          </button>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {SECTIONS.map((each) => {
          const active = each === section
          return (
            <button
              key={each}
              type="button"
              onClick={() => setSection(each)}
              aria-pressed={active}
              className={cn(
                'rounded-full px-4 py-2 text-xs font-bold cursor-pointer',
                active
                  ? 'bg-[#38BDF8] text-[#111015]'
                  : light
                    ? 'border border-[#0D0D0D]/15'
                    : 'border border-[#38BDF8]/25',
              )}
            >
              {SECTION_LABELS[each]} ({inSection(each).length})
            </button>
          )
        })}
        <span className="text-[11px] opacity-60">
          {inSection(section).length} item{inSection(section).length === 1 ? '' : 's'} in{' '}
          {SECTION_LABELS[section]}
        </span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {events.filter((ev) => eventSection(ev) === section).map((ev) => (
          <div
            key={ev.id}
            className={cn(
              'rounded-2xl border p-5 space-y-3',
              light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#17161B] border-[#38BDF8]/18'
            )}
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs text-[#38BDF8]">
                {ev.code} • {SECTION_LABELS[eventSection(ev)]}
              </span>
              <StatusBadge label={ev.resultsPublished ? 'Published' : ev.status.replace('_', ' ')} variant={ev.resultsPublished ? 'green' : 'gold'} />
            </div>
            <h3 className="font-heading text-lg font-bold">{ev.title}</h3>
            <p className="text-xs opacity-75">
              {ev.participationType} ({ev.minMembers}–{ev.maxMembers} members) • Max {ev.maxEntriesPerCollege}/college •{' '}
              {ev.minutesPerContestant ?? ev.durationMinutes} min per contestant
            </p>
            <div className="flex items-center justify-between gap-2 pt-1">
              <div className="text-xs opacity-70">
                Points: 1st ({ev.pointsConfig.first}) • 2nd ({ev.pointsConfig.second}) • 3rd ({ev.pointsConfig.third})
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => openEdit(ev)}
                  className="rounded-lg bg-[#1D9FD8]/20 text-[#38BDF8] px-2.5 py-1 text-xs inline-flex items-center gap-1 cursor-pointer"
                >
                  <Pencil className="w-3 h-3" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => deleteEvent(ev.id)}
                  className="rounded-lg bg-rose-500/20 text-rose-400 px-2.5 py-1 text-xs inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" /> Delete
                </button>
              </div>
            </div>
          </div>
        ))}
        {inSection(section).length === 0 && (
          <p className="rounded-2xl border border-current/15 p-5 text-sm opacity-70">
            Nothing in {SECTION_LABELS[section]} yet. Use Add Program and pick the section, or open an
            item's Edit and move it here.
          </p>
        )}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editingId ? 'Edit Program' : 'Add New Program'} light={light}>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <input type="text" required value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Code (TF-01)" className="rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm font-mono" />
            <input type="text" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Program Title" className="col-span-2 rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm" />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <CustomSelect
              value={formSection}
              onChange={(v) => setFormSection(v as EventSection)}
              options={[
                { value: 'dawa', label: 'Category: Dawa' },
                { value: 'hifz', label: 'Category: Hifz' },
              ]}
            />
            <CustomSelect
              value={participationType}
              onChange={(v) => setParticipationType(v as 'individual' | 'group')}
              options={[
                { value: 'individual', label: 'Individual' },
                { value: 'group', label: 'Group' },
              ]}
            />
            <CustomSelect
              value={stageType}
              onChange={(v) => setStageType(v as 'stage' | 'off_stage')}
              options={[
                { value: 'stage', label: 'Stage' },
                { value: 'off_stage', label: 'Off-Stage' },
              ]}
            />
            <input type="number" min={1} value={durationMinutes} onChange={(e) => setDurationMinutes(Number(e.target.value))} placeholder="Mins" className="rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm" />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase tracking-wide opacity-60" htmlFor="minutes-per-contestant">
              Minutes per contestant
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                id="minutes-per-contestant"
                type="number"
                min={1}
                value={minutesPerContestant}
                onChange={(e) => setMinutesPerContestant(Number(e.target.value))}
                className="w-24 rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm"
              />
              <span className="text-[11px] opacity-60">
                The program's length is this times its contestants, which come from the entries
                colleges send in for that gateway's day.
              </span>
            </div>
          </div>
          <button type="submit" className="w-full rounded-xl bg-[#38BDF8] text-[#111015] py-2.5 text-xs font-bold cursor-pointer">
            {editingId ? 'Save Changes' : 'Create Program'}
          </button>
        </form>
      </Modal>
    </div>
  )
}

export const AdminRegistrationsPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const registrations = useFestStore((s) => s.registrations)
  const events = useFestStore((s) => s.events)
  const colleges = useFestStore((s) => s.colleges)
  const participants = useFestStore((s) => s.participants)
  const programs = useFestStore((s) => s.programs)
  const scheduleSettings = useFestStore((s) => s.scheduleSettings)
  const scores = useFestStore((s) => s.scores)
  const registrationOpen = useFestStore((s) => s.registrationOpen)
  const registrationGateways = useFestStore((s) => s.registrationGateways)
  const setGatewayRegistrationOpen = useFestStore((s) => s.setGatewayRegistrationOpen)
  const participationLimits = useFestStore((s) => s.participationLimits)
  // Students, entries and students-on-entries, the same three numbers the Overview
  // shows: an entry is never counted as a student and a student is never counted
  // as an entry.
  const counts = useMemo(() => festCounts(participants, registrations), [participants, registrations])
  const deleteRegistration = useFestStore((s) => s.deleteRegistration)
  const [pendingDeleteReg, setPendingDeleteReg] = useState<{ id: string; label: string } | null>(null)
  const updateRegistration = useFestStore((s) => s.updateRegistration)
  const showToast = useFestStore((s) => s.showToast)
  const [gatewayFilter, setGatewayFilter] = useState<string>('all')
  // The desk prints one gateway at a time: whichever chip is on screen, and Gateway 1
  // when the screen is showing every gateway.
  const deskGateway = gatewayFilter === 'all' ? GATEWAYS[0] : gatewayFilter
  const [collegeFilter, setCollegeFilter] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState<string>('')
  const [viewMode] = useState<'by-college' | 'entries' | 'students'>('by-college')
  const [registrationsTab, setRegistrationsTab] = useState<'colleges' | 'programs'>('colleges')
  const [openProgramId, setOpenProgramId] = useState<string | null>(null)
  const [openStudentId, setOpenStudentId] = useState<string | null>(null)
  // One program row of the open student is edited at a time.
  const [editingRegId, setEditingRegId] = useState<string | null>(null)
  const renumberCodeLetters = useFestStore((s) => s.renumberCodeLetters)
  const renumberGatewayCodeLetters = useFestStore((s) => s.renumberGatewayCodeLetters)
  const [assignLettersOpen, setAssignLettersOpen] = useState(false)
  // Which gateway's own renumber is being confirmed, if any. Gateway 1 never appears here.
  const [renumberGatewayOpen, setRenumberGatewayOpen] = useState<string | null>(null)
  // Inside a college: Senior / Junior / General, by the program's own category.
  const [collegeCategoryFilter, setCollegeCategoryFilter] = useState<'all' | 'junior' | 'senior' | 'general'>('all')
  const [printOpen, setPrintOpen] = useState(false)
  const [printGateway, setPrintGateway] = useState<string>('all')
  const [printEventId, setPrintEventId] = useState<string>('all')
  const [printBusy, setPrintBusy] = useState(false)
  const [syncingRegs, setSyncingRegs] = useState(false)
  const softCard = cn('rounded-2xl border', light ? 'bg-white border-[#0D0D0D]/10' : 'bg-[#131216] border-white/[0.08]')

  const handleSyncRegistrations = async () => {
    setSyncingRegs(true)
    try {
      await syncFestStateFromSupabase(true)
    } finally {
      setSyncingRegs(false)
    }
  }

  // Edit dialog state. Everything the entry holds can be corrected here: the
  // event, the artists on it, the captain, the team name and the code letter.
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editEventId, setEditEventId] = useState('')
  const [editParticipantIds, setEditParticipantIds] = useState<string[]>([])
  const [editCaptainId, setEditCaptainId] = useState('')
  const [editTeamName, setEditTeamName] = useState('')
  const [editCodeLetter, setEditCodeLetter] = useState('')
  const [editError, setEditError] = useState<string | null>(null)

  const editingReg = registrations.find((r) => r.id === editingId) ?? null
  const editEvent = events.find((e) => e.id === editEventId)
  const editCollegeParticipants = editingReg
    ? participants.filter((p) => p.collegeId === editingReg.collegeId)
    : []
  const editMaxMembers = editEvent?.maxMembers ?? 1
  const editMinMembers = editEvent?.minMembers ?? 1

  const openEdit = (reg: Registration) => {
    setEditingId(reg.id)
    setEditEventId(reg.eventId)
    setEditParticipantIds(reg.participantIds)
    setEditCaptainId(reg.captainId ?? reg.participantIds[0] ?? '')
    setEditTeamName(reg.teamName ?? '')
    setEditCodeLetter(codeText(reg.codeLetter))
    setEditError(null)
  }

  const closeEdit = () => {
    setEditingId(null)
    setEditError(null)
  }

  const toggleEditParticipant = (pid: string) => {
    setEditError(null)
    setEditParticipantIds((prev) => {
      if (prev.includes(pid)) {
        const next = prev.filter((x) => x !== pid)
        if (editCaptainId === pid) setEditCaptainId(next[0] ?? '')
        return next
      }
      if (prev.length >= editMaxMembers) {
        setEditError(`${editEvent?.title ?? 'This event'} allows a maximum of ${editMaxMembers} participant(s).`)
        return prev
      }
      return [...prev, pid]
    })
  }

  const saveEdit = () => {
    if (!editingReg || !editEvent) return
    if (editParticipantIds.length < editMinMembers || editParticipantIds.length > editMaxMembers) {
      setEditError(
        `${editEvent.title} needs ${
          editMinMembers === editMaxMembers ? `exactly ${editMinMembers}` : `${editMinMembers} to ${editMaxMembers}`
        } participant(s).`,
      )
      return
    }
    if (!editCodeLetter.trim()) {
      setEditError('Code letter cannot be empty.')
      return
    }
    updateRegistration(editingReg.id, {
      eventId: editEventId,
      participantIds: editParticipantIds,
      captainId: editCaptainId || editParticipantIds[0],
      teamName: editEvent.participationType === 'individual' ? undefined : editTeamName.trim() || undefined,
      codeLetter: editCodeLetter.trim().toUpperCase(),
    })
    closeEdit()
  }

  // A gateway view scopes everything below it: its colleges, its entries and its programs.
  const scopedCollegeIds = useMemo(
    () =>
      new Set(
        colleges
          .filter((c) => gatewayFilter === 'all' || collegeGateway(c) === gatewayFilter)
          .map((c) => c.id),
      ),
    [colleges, gatewayFilter],
  )
  const gatewayRegistrations = useMemo(
    () => registrations.filter((reg) => scopedCollegeIds.has(reg.collegeId)),
    [registrations, scopedCollegeIds],
  )

  const filteredRegs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return registrations.filter((reg) => {
      const col = colleges.find((c) => c.id === reg.collegeId)
      const gw = reg.gateway || col?.district || ''
      if (gatewayFilter !== 'all' && gw !== gatewayFilter) return false
      if (collegeFilter !== 'all' && reg.collegeId !== collegeFilter) return false
      if (q) {
        const ev = events.find((e) => e.id === reg.eventId)
        const regParticipants = reg.participantIds
          .map((pid) => participants.find((p) => p.id === pid))
          .filter(Boolean)
        const matchesProgram =
          (ev?.title.toLowerCase().includes(q) ?? false) ||
          (ev?.code.toLowerCase().includes(q) ?? false) ||
          codeText(reg.codeLetter).toLowerCase().includes(q)
        const matchesCollege =
          (col?.name.toLowerCase().includes(q) ?? false) ||
          (col?.code.toLowerCase().includes(q) ?? false)
        const matchesParticipant = regParticipants.some(
          (p) =>
            (p?.fullName.toLowerCase().includes(q) ?? false) ||
            (p?.chestNumber.toLowerCase().includes(q) ?? false)
        )
        if (!matchesProgram && !matchesCollege && !matchesParticipant) return false
      }
      return true
    })
  }, [registrations, colleges, events, participants, gatewayFilter, collegeFilter, searchQuery])

  // One row per college, registered or not, so the pending ones are visible too.
  const collegeRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return colleges
      .filter((c) => gatewayFilter === 'all' || collegeGateway(c) === gatewayFilter)
      .filter((c) => collegeFilter === 'all' || c.id === collegeFilter)
      .map((college) => {
        const collegeItems = registrations.filter((reg) => reg.collegeId === college.id)
        // The age-group filter only exists inside an open college, so the grid above
        // keeps showing every entry.
        const items =
          collegeFilter !== 'all' && collegeCategoryFilter !== 'all'
            ? collegeItems.filter(
                (reg) => eventCategoryGroup(events.find((e) => e.id === reg.eventId)) === collegeCategoryFilter,
              )
            : collegeItems
        const studentIds = new Set(items.flatMap((reg) => reg.participantIds))
        const lastSubmit = items.reduce((latest, reg) => {
          const time = new Date(reg.submittedAt).getTime()
          return Number.isNaN(time) ? latest : Math.max(latest, time)
        }, 0)
        return { college, items, studentCount: studentIds.size, lastSubmit }
      })
      .filter((row) => {
        if (!q) return true
        if (row.college.name.toLowerCase().includes(q) || row.college.code.toLowerCase().includes(q)) return true
        return row.items.some((reg) => {
          const ev = events.find((e) => e.id === reg.eventId)
          if (ev && (ev.title.toLowerCase().includes(q) || ev.code.toLowerCase().includes(q))) return true
          if (codeText(reg.codeLetter).toLowerCase().includes(q)) return true
          return reg.participantIds.some((pid) => {
            const student = participants.find((p) => p.id === pid)
            return Boolean(
              student &&
                (student.fullName.toLowerCase().includes(q) || student.chestNumber.toLowerCase().includes(q)),
            )
          })
        })
      })
      .sort(
        (a, b) =>
          gatewayOrder(collegeGateway(a.college)) - gatewayOrder(collegeGateway(b.college)) ||
          a.college.code.localeCompare(b.college.code),
      )
  }, [colleges, registrations, events, participants, gatewayFilter, collegeFilter, collegeCategoryFilter, searchQuery])

  // Photos are not in the shared payload any more: this page draws students from every
  // college in view, so it asks for exactly those colleges' photos, one read each. A
  // college with a roster but no entries still has students to draw, so it is asked for
  // too - asking only for colleges with entries left those students without faces.
  const collegesWithStudents = useMemo(() => {
    const ids = new Set<string>()
    for (const person of participants) if (person.collegeId) ids.add(person.collegeId)
    return ids
  }, [participants])
  const photoCollegeIds = useMemo(
    () =>
      collegeRows
        .filter((row) => row.items.length > 0 || collegesWithStudents.has(row.college.id))
        .map((row) => row.college.id),
    [collegeRows, collegesWithStudents],
  )
  useCollegePhotos(photoCollegeIds)

  // A college is registered only when every program its gateway day runs has an
  // entry; with some entered it has started, and with none it has not registered.
  const registrationProgress = useMemo(
    () => collegeRegistrationProgressMap(colleges, registrations, programs, events),
    [colleges, registrations, programs, events],
  )
  const progressOf = (collegeId: string) =>
    registrationProgress.get(collegeId) ?? { state: 'not_started' as const, filled: 0, target: 0 }
  const registeredCount = colleges.filter((c) => progressOf(c.id).state === 'complete').length
  const startedCount = colleges.filter((c) => progressOf(c.id).state === 'started').length
  const codeRenumber = useMemo(() => buildCodeLetterRenumber(participants, colleges), [participants, colleges])
  const gatewayRenumber = useMemo(
    () => (renumberGatewayOpen ? buildGatewayCodeLetterRenumber(participants, colleges, renumberGatewayOpen) : null),
    [participants, colleges, renumberGatewayOpen],
  )
  const pendingCount = colleges.length - registeredCount - startedCount

  const formatSubmitTime = (time: number) =>
    time > 0
      ? new Date(time).toLocaleString(undefined, {
          day: '2-digit',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        })
      : '—'

  // The exports follow the filters on screen, so what is downloaded is what is seen.
  const exportRows = () =>
    collegeRows.flatMap((row) => {
      const gateway = collegeGateway(row.college)
      const progress = progressOf(row.college.id)
      if (row.items.length === 0) {
        return [
          [
            row.college.code,
            row.college.name,
            gateway,
            REGISTRATION_STATE_LABELS[progress.state],
            '0',
            '0',
            '',
            '',
            '',
            '',
            '',
            '',
          ],
        ]
      }
      return row.items
        .slice()
        .sort((a, b) => new Date(a.submittedAt).getTime() - new Date(b.submittedAt).getTime())
        .map((reg) => {
          const ev = events.find((e) => e.id === reg.eventId)
          const names = reg.participantIds
            .map((pid) => entryPerson(reg, pid, participants)?.fullName ?? '')
            .filter(Boolean)
          const chests = reg.participantIds
            .map((pid) => entryPerson(reg, pid, participants)?.chestNumber ?? '')
            .filter(Boolean)
          return [
            row.college.code,
            row.college.name,
            gateway,
            REGISTRATION_STATE_LABELS[progress.state],
            String(row.items.length),
            String(row.studentCount),
            ev?.code ?? '',
            ev?.title ?? '',
            names.join(' / '),
            chests.join(' / '),
            reg.codeLetter,
            formatSubmitTime(new Date(reg.submittedAt).getTime()),
          ]
        })
    })

  const exportCollegeWiseCsv = () => {
    downloadCsvFile(
      'thanafus-registration-control.csv',
      [
        'College Code',
        'College',
        'Gateway',
        'Status',
        'Entries',
        'Students',
        'Event Code',
        'Event',
        'Participants',
        'Chest Numbers',
        'Code Letter',
        'Submitted At',
      ],
      exportRows(),
    )
    showToast('Registration control CSV downloaded')
  }

  /**
   * The Programs tab as a file he can open in Excel or Google Sheets: how many
   * events there are, then one row per program with its entries and how many
   * students are behind them. A group entry brings a whole team, so the students
   * are counted as people, never as entries. It follows the gateway pill he is on.
   */
  const exportProgramsCsv = () => {
    const scope = gatewayFilter === 'all' ? 'All gateways' : gatewayFilter
    const rows = events
      .map((ev) => {
        const regs = gatewayRegistrations.filter((reg) => reg.eventId === ev.id)
        const people = new Set<string>()
        for (const reg of regs) for (const pid of reg.participantIds ?? []) people.add(pid)
        return {
          code: ev.code,
          title: ev.title,
          category: ev.ageCategories.map((each) => each.replace('_', ' ')).join(' / ') || ev.category,
          type: ev.participationType === 'group' ? 'Group' : 'Individual',
          stage: ev.stageType === 'stage' ? 'Stage' : 'Off-stage',
          entries: regs.length,
          students: people.size,
        }
      })
      .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }))
    const studentsInScope = new Set<string>()
    for (const reg of gatewayRegistrations) for (const pid of reg.participantIds ?? []) studentsInScope.add(pid)

    const cell = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`
    const lines = [
      ['Scope', scope],
      ['Events', rows.length],
      ['Entries', gatewayRegistrations.length],
      ['Students', studentsInScope.size],
      [],
      ['Code', 'Program', 'Category', 'Type', 'Stage', 'Entries', 'Students'],
      ...rows.map((row) => [
        row.code,
        row.title,
        row.category,
        row.type,
        row.stage,
        row.entries,
        row.students,
      ]),
    ].map((line) => line.map(cell).join(','))
    // The BOM keeps Excel from mangling the dash in titles like "Hifz — 10 Juz".
    const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `thanafus-programs-${gatewayFilter === 'all' ? 'all-gateways' : gatewayShort(gatewayFilter).toLowerCase().replace(/\s+/g, '-')}.csv`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    showToast(`Programs CSV downloaded for ${scope}`)
  }

  const exportCollegeWisePdf = () => {
    const scope =
      gatewayFilter === 'all' ? 'All gateways' : gatewayFilter
    const sections: PdfTableSection[] = GATEWAYS.filter(
      (gateway) => gatewayFilter === 'all' || gateway === gatewayFilter,
    ).map((gateway) => {
      const rows = collegeRows.filter((row) => collegeGateway(row.college) === gateway)
      const gatewayCounts = gatewayRegistrationCounts(
        rows.map((row) => row.college),
        registrationProgress,
      )
      return {
        heading: `${gatewayShort(gateway)} — ${gatewayCounts.complete} of ${rows.length} registered · ${gatewayCounts.started} started`,
        emptyNote: 'No colleges in this view.',
        columns: [
          { label: 'College', width: 130 },
          { label: 'Event', width: 120 },
          { label: 'Participants', width: 140 },
          { label: 'Code', width: 45 },
          { label: 'Submitted', width: 64 },
        ],
        rows: rows.flatMap((row) => {
          if (row.items.length === 0) {
            return [[`${row.college.code} — ${row.college.name}`, 'Not registered', '', '', '']]
          }
          return row.items.map((reg) => {
            const ev = events.find((e) => e.id === reg.eventId)
            const names = reg.participantIds
              .map((pid) => {
                const person = entryPerson(reg, pid, participants)
                return person ? `${person.fullName} (${person.chestNumber})` : ''
              })
              .filter(Boolean)
              .join(', ')
            return [
              `${row.college.code} — ${row.college.name}`,
              ev ? `${ev.code} ${ev.title}` : 'Unknown event',
              names || `${reg.participantIds.length} participant(s)`,
              reg.codeLetter,
              formatSubmitTime(new Date(reg.submittedAt).getTime()),
            ]
          })
        }),
      }
    })
    const blob = buildTablePdf({
      title: 'THANAFUS 7.0 — Registration Control',
      subtitle: `${registeredCount} of ${colleges.length} colleges registered • ${startedCount} started • ${pendingCount} not started`,
      meta: `${scope} • ${collegeRows.length} colleges in view`,
      sections,
    })
    downloadBlob(blob, 'thanafus-registration-control.pdf')
    showToast('Registration control PDF downloaded')
  }

  // One program's two desk forms: the tabulation sheet and the stage slip, filled
  // from that program's entries and scoped to the gateway in view.
  const exportProgramPdf = async (eventId: string) => {
    const programEvent = events.find((e) => e.id === eventId)
    const sheets = buildPrintSheets({ eventId, gateway: gatewayFilter })
    if (sheets.length === 0) {
      showToast('Nothing to print for this program yet')
      return
    }
    try {
      const blob = await buildPrintFormsPdf(
        sheets,
        `THANAFUS 7.0 • ${programEvent?.code ?? ''} ${programEvent?.title ?? ''} • ${
          gatewayFilter === 'all' ? 'All gateways' : gatewayFilter
        } • printed ${new Date().toLocaleString()}`,
      )
      downloadBlob(blob, `thanafus-${(programEvent?.code ?? 'program').toLowerCase()}-forms.pdf`)
      showToast('Tabulation sheet and stage slip downloaded')
    } catch {
      showToast('Could not build the print PDF')
    }
  }

  // The Session line on the printed forms: the program's own session, Hifz or Dawa.
  // Nothing on the form is typed by hand; the sheet fills it from the program.
  const sectionFor = (event: EventItem | undefined): string => {
    const section = String(event?.section ?? (event ? eventSection(event) : '') ?? '').toLowerCase()
    if (section === 'hifz') return 'Hifz'
    if (section === 'dawa') return 'Dawa'
    if (!section) return 'General'
    return section.charAt(0).toUpperCase() + section.slice(1)
  }

  const rankLabel = (position?: 1 | 2 | 3): string =>
    position === 1 ? '1st' : position === 2 ? '2nd' : position === 3 ? '3rd' : ''

  // The stage an item runs on in a gateway: the stage the Schedule Manager holds
  // for that program, else the one the circular gives the item. A gateway runs four
  // stages, so the slip has to carry the stage it belongs to.
  const stageNameFor = (gateway: string, eventId: string): string => {
    const venueId =
      programs.find((program) => program.gateway === gateway && program.eventId === eventId)?.placement?.venueId ??
      defaultVenueFor(scheduleSettings, gateway, eventId) ??
      null
    if (!venueId) return ''
    return venueOptions(scheduleSettings, gateway).find((venue) => venue.id === venueId)?.name ?? ''
  }

  // One tabulation sheet and one stage slip per item, per gateway: ranks and
  // points are awarded inside a gateway, so a sheet never mixes gateways.
  const buildPrintSheets = (scope?: { eventId?: string; gateway?: string }): PrintFormSheet[] => {
    const gatewayScope = scope?.gateway ?? printGateway
    const eventScope = scope?.eventId ?? printEventId
    const gateways = gatewayScope === 'all' ? [...GATEWAYS] : [gatewayScope]
    const scopeEvents = events.filter((ev) => eventScope === 'all' || ev.id === eventScope)
    const sheets: PrintFormSheet[] = []

    gateways.forEach((gateway) => {
      scopeEvents.forEach((event) => {
        const entries = registrations
          .filter((reg) => {
            if (reg.eventId !== event.id) return false
            if (reg.status === 'rejected') return false
            const college = colleges.find((c) => c.id === reg.collegeId)
            if (!college || collegeGateway(college) !== gateway) return false
            // An entry left over from before a wipe can point at students who are no
            // longer on any roster. It has nobody to print, so it must not take a
            // numbered line on the sheet and push every real contestant down one.
            const onRoster = reg.participantIds.some(
              (pid) => participants.some((person) => person.id === pid) ||
                Boolean(reg.participants?.find((carried) => carried.id === pid && carried.fullName)),
            )
            if (!onRoster) return false
            // A row with no name, no chest number and no code letter prints an empty
            // line a judge cannot use. It must not take a numbered line either.
            const named = reg.participantIds.some((pid) => {
              const person = participants.find((candidate) => candidate.id === pid)
              return Boolean(person && (person.fullName || person.chestNumber || person.codeLetter))
            })
            return named || Boolean(codeText(reg.codeLetter))
          })
          .slice()
          .sort((a, b) => codeText(a.codeLetter).localeCompare(codeText(b.codeLetter), undefined, { numeric: true }))

        if (entries.length === 0) return

        const rows = entries.map((reg, index) => {
          const eventScores = scores
            .filter((score) => score.registrationId === reg.id && score.eventId === event.id)
            .slice()
            .sort((a, b) => a.judgeId.localeCompare(b.judgeId))
          const marks = eventScores.slice(0, 3).map((score) => String(score.totalScore))
          const totalValue = eventScores.reduce((sum, score) => sum + (Number(score.totalScore) || 0), 0)
          const withGrade = eventScores.find((score) => score.grade)
          const withPosition = eventScores.find((score) => score.position)
          const points = Math.max(0, ...eventScores.map((score) => Number(score.pointsAwarded) || 0))
          // The paper carries the assigned code letter; the roster keeps the chest number.
          const chestNumbers = reg.participantIds
            .map((pid) => printedChestFor(participants.find((p) => p.id === pid)))
            .filter(Boolean)
            .join(', ')
          return {
            serial: index + 1,
            codeLetter: codeText(reg.codeLetter),
            chestNumbers,
            judgeMarks: [marks[0] ?? '', marks[1] ?? '', marks[2] ?? ''] as [string, string, string],
            total: eventScores.length > 0 ? String(totalValue) : '',
            grade: withGrade?.grade ?? '',
            rank: rankLabel(withPosition?.position),
            point: points > 0 ? String(points) : '',
          }
        })

        const slipRows = entries.flatMap((reg) => {
          const college = colleges.find((c) => c.id === reg.collegeId)
          const people = reg.participantIds
            .map((pid) => participants.find((p) => p.id === pid))
            .filter(
              (person): person is NonNullable<typeof person> =>
                Boolean(person && (person.fullName || person.chestNumber || person.codeLetter)),
            )
          if (people.length === 0) return []
          return people.map((person) => ({
            codeLetter: codeText(reg.codeLetter),
            chest: printedChestFor(person!),
            name: person!.fullName,
            college: college?.name ?? '',
          }))
        })

        sheets.push({
          gateway,
          stage: stageNameFor(gateway, event.id),
          section: sectionFor(event),
          eventCode: event.code,
          eventTitle: event.title,
          rows,
          slipRows,
        })
      })
    })

    return sheets
  }

  const exportPrintForms = async () => {
    const sheets = buildPrintSheets()
    if (sheets.length === 0) {
      showToast('Nothing to print for that selection yet')
      return
    }
    setPrintBusy(true)
    try {
      const scopeGateway = printGateway === 'all' ? 'All gateways' : gatewayShort(printGateway)
      const scopeEvent =
        printEventId === 'all' ? 'All items' : events.find((ev) => ev.id === printEventId)?.code ?? 'One item'
      const blob = await buildPrintFormsPdf(
        sheets,
        `THANAFUS 7.0 • ${scopeGateway} • ${scopeEvent} • ${sheets.length} sheet(s) • printed ${new Date().toLocaleString()}`,
      )
      const name =
        printEventId === 'all'
          ? `thanafus-forms-${printGateway === 'all' ? 'all-gateways' : gatewayShort(printGateway).toLowerCase().replace(/\s+/g, '-')}.pdf`
          : `thanafus-forms-${events.find((ev) => ev.id === printEventId)?.code.toLowerCase() ?? 'item'}.pdf`
      downloadBlob(blob, name)
      showToast(`${sheets.length} item sheet(s) downloaded`)
      setPrintOpen(false)
    } catch {
      showToast('Could not build the print PDF')
    } finally {
      setPrintBusy(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-[10px] font-black uppercase tracking-[0.22em] text-[#F4A629]">Admin Command</p>
          <h1 className="font-heading text-2xl font-extrabold sm:text-3xl">Registration Control</h1>
          <p className="text-xs leading-relaxed opacity-70">
            Every college, what it entered and who is on each entry. A college reads as registered only once every
            program on its gateway day has an entry; until then it has started, or not registered at all.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div
            className={cn(
              'flex items-end gap-5 rounded-xl border px-4 py-2.5',
              light ? 'border-[#6CD2F5]/45 bg-[#6CD2F5]/12' : 'border-[#6CD2F5]/30 bg-[#6CD2F5]/10',
            )}
          >
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.18em] opacity-70">Students</p>
              <p className="font-heading text-xl font-extrabold tabular-nums text-[#6CD2F5]">{counts.students}</p>
            </div>
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.18em] opacity-70">Entries</p>
              <p className="font-heading text-xl font-extrabold tabular-nums text-[#6CD2F5]">{counts.entries}</p>
            </div>
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.18em] opacity-70">On an entry</p>
              <p className="font-heading text-xl font-extrabold tabular-nums text-[#6CD2F5]">
                {counts.studentsOnEntries}
              </p>
            </div>
          </div>
          <DeskStudentListButton
            gateway={deskGateway}
            scope={deskGateway}
            label={`Student list PDF · ${gatewayShort(deskGateway)}`}
            className="px-4 py-2.5 text-xs"
          />
          <button
            type="button"
            onClick={() => void handleSyncRegistrations()}
            disabled={syncingRegs}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#6CD2F5]/35 bg-[#6CD2F5]/10 text-[#6CD2F5] hover:bg-[#6CD2F5]/20 px-3.5 py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={cn('w-3.5 h-3.5', syncingRegs && 'animate-spin')} />
            {syncingRegs ? 'Syncing...' : 'Sync Live'}
          </button>
          <button
            type="button"
            onClick={() => setAssignLettersOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#F4A629]/45 bg-[#F4A629]/10 px-3.5 py-2.5 text-xs font-semibold text-[#F4A629] hover:bg-[#F4A629]/20 cursor-pointer"
          >
            <Hash className="w-3.5 h-3.5" />
            Code letters
          </button>
          {/* One window per gateway, because each gateway runs on its own day: Gateway 1's
              entries close when Gateway 1 is over while Gateways 2 and 3 keep taking them.
              A closed gateway is locked at the database too, not only drawn here. */}
          <div
            className={cn(
              'flex flex-wrap items-center gap-1.5 rounded-xl border px-1.5 py-1.5',
              light ? 'border-[#0D0D0D]/10 bg-[#0D0D0D]/[0.03]' : 'border-white/10 bg-white/5',
            )}
          >
            <span className="pl-1.5 pr-0.5 text-[10px] font-black uppercase tracking-[0.16em] opacity-60">
              Registration
            </span>
            {GATEWAYS.map((gw) => {
              const open = gatewayRegistrationOpen({ registrationOpen, registrationGateways }, gw)
              return (
                <button
                  key={gw}
                  type="button"
                  aria-pressed={open}
                  title={`${gw}: registration ${open ? 'open' : 'closed'}. Click to ${open ? 'close' : 'open'} it.`}
                  onClick={() => setGatewayRegistrationOpen(gw, !open)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold cursor-pointer transition',
                    open
                      ? 'border-emerald-500/30 bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30'
                      : 'border-rose-500/30 bg-rose-500/20 text-rose-400 hover:bg-rose-500/30',
                  )}
                >
                  {open ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                  {gatewayShort(gw)}
                  <span className="opacity-75">{open ? 'OPEN' : 'CLOSED'}</span>
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {gatewayFilter !== 'all' ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F4A629]/30 bg-[#F4A629]/5 px-3 py-2">
          <button
            type="button"
            onClick={() => {
              setGatewayFilter('all')
              setCollegeFilter('all')
              setOpenProgramId(null)
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-2.5 py-1.5 text-[11px] font-bold cursor-pointer hover:bg-white/5"
          >
            ← All gateways
          </button>
          <span className="text-[11px] font-semibold opacity-70">
            {gatewayFilter} · {scopedCollegeIds.size} colleges
          </span>
          {gatewayFilter === GATEWAYS[1] || gatewayFilter === GATEWAYS[2] ? (
            <button
              type="button"
              onClick={() => setRenumberGatewayOpen(gatewayFilter)}
              title={`Number only the students of ${gatewayShort(gatewayFilter)}, starting after the highest number in use. Gateway 1 is never touched.`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#F4A629]/45 bg-[#F4A629]/10 px-2.5 py-1.5 text-[11px] font-bold text-[#F4A629] cursor-pointer hover:bg-[#F4A629]/20"
            >
              <Hash className="w-3.5 h-3.5" />
              Renumber {gatewayShort(gatewayFilter)}
            </button>
          ) : null}
        </div>
      ) : null}

      {/* Gateway Pills + View Mode */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(['all', ...GATEWAYS] as string[]).map((gw) => {
            const counts = gatewayRegistrationCounts(
              colleges.filter((c) => gw === 'all' || collegeGateway(c) === gw),
              registrationProgress,
            )
            return (
              <button
                key={gw}
                type="button"
                onClick={() => {
                  setGatewayFilter(gw)
                  setCollegeFilter('all')
                  setOpenProgramId(null)
                }}
                className={cn(
                  'px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer transition',
                  gatewayFilter === gw
                    ? 'bg-[#F4A629] text-[#0D0D0D]'
                    : 'border border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
                )}
              >
                {gw !== 'all' && !gatewayRegistrationOpen({ registrationOpen, registrationGateways }, gw) ? (
                  <Lock className="mr-1 inline h-3 w-3 align-[-2px]" />
                ) : null}
                {gw === 'all'
                  ? `All gateways (${counts.complete}/${counts.total} registered · ${counts.started} started)`
                  : `${gatewayShort(gw)} (${counts.complete}/${counts.total} registered · ${counts.started} started)`}
              </button>
            )
          })}
        </div>

        <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 p-1">
          <button
            type="button"
            onClick={() => {
              setRegistrationsTab('colleges')
              setCollegeFilter('all')
              setOpenProgramId(null)
            }}
            className={cn(
              'px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition',
              registrationsTab === 'colleges' ? 'bg-[#F4A629] text-[#0D0D0D]' : 'text-slate-300 hover:text-white'
            )}
          >
            Colleges ({scopedCollegeIds.size})
          </button>
          <button
            type="button"
            onClick={() => {
              setRegistrationsTab('programs')
              setCollegeFilter('all')
            }}
            className={cn(
              'px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition',
              registrationsTab === 'programs' ? 'bg-[#F4A629] text-[#0D0D0D]' : 'text-slate-300 hover:text-white'
            )}
          >
            Programs ({events.length})
          </button>
        </div>
      </div>

      {/* Program Search Bar + College Filter */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search program (e.g. Qira'ath, TF-01), student name, chest no, or college..."
            className={cn(
              'w-full pl-10 pr-4 py-2.5 rounded-xl border text-xs outline-none',
              light ? 'bg-white border-[#0D0D0D]/15 text-[#0D0D0D]' : 'bg-[#131216] border-white/15 text-white'
            )}
          />
        </div>
        {registrationsTab === 'programs' ? (
          <button
            type="button"
            onClick={exportProgramsCsv}
            aria-label={`Export the programs on ${gatewayFilter === 'all' ? 'all gateways' : gatewayShort(gatewayFilter)} with their entries and students`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#F4A629]/45 bg-[#F4A629]/10 px-3.5 py-2.5 text-xs font-bold text-[#F4A629] cursor-pointer hover:bg-[#F4A629]/20"
          >
            <Download className="h-3.5 w-3.5" /> Export
          </button>
        ) : null}
      </div>

      {registrationsTab === 'programs' ? (
        <div className="space-y-2.5">
          {openProgramId ? (
            (() => {
              const openEvent = events.find((e) => e.id === openProgramId)
              const programRegs = gatewayRegistrations.filter((reg) => reg.eventId === openProgramId)
              const programStudents = programRegs.flatMap((reg) =>
                (reg.participantIds ?? []).map((pid) => ({
                  reg,
                  person: participants.find((p) => p.id === pid),
                })),
              )
              return (
                <>
                  <button
                    type="button"
                    onClick={() => setOpenProgramId(null)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 px-3 py-2 text-xs font-bold cursor-pointer hover:bg-white/5"
                  >
                    ← All programs
                  </button>
                  <div className={cn(softCard, 'space-y-2 p-3.5')}>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg bg-[#F4A629]/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#F4A629]">
                        {openEvent?.code ?? 'PROG'}
                      </span>
                      <span className="text-sm font-bold">{openEvent?.title ?? 'Program'}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                      <span className="rounded-lg bg-current/10 px-1.5 py-0.5 font-semibold">
                        {programRegs.length} {programRegs.length === 1 ? 'entry' : 'entries'}
                      </span>
                      <span className="rounded-lg bg-current/10 px-1.5 py-0.5 font-semibold">
                        {programStudents.length} {programStudents.length === 1 ? 'student' : 'students'}
                      </span>
                      <button
                        type="button"
                        onClick={() => void exportProgramPdf(openProgramId)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#F4A629] px-2.5 py-1.5 text-[10px] font-extrabold text-[#0D0D0D] cursor-pointer hover:brightness-105"
                      >
                        <FileDown className="h-3 w-3" /> Export PDF
                      </button>
                    </div>
                    {programRegs.length === 0 ? (
                      <p className="text-[11px] opacity-60">No college has entered this program yet.</p>
                    ) : (
                      programRegs.map((reg) => {
                        const college = colleges.find((c) => c.id === reg.collegeId)
                        const names = (reg.participantIds ?? []).map(
                          (pid) => participants.find((p) => p.id === pid) ?? entryPerson(reg, pid, participants),
                        )
                        return (
                          <div
                            key={reg.id}
                            className={cn('rounded-xl border p-2.5', light ? 'border-[#0D0D0D]/10 bg-slate-50' : 'border-white/10 bg-white/[0.03]')}
                          >
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-[10px] font-bold text-[#F4A629]">{college?.code ?? reg.collegeId}</span>
                              <span className="text-xs font-semibold">{college?.name ?? 'College'}</span>
                              <span className="rounded-md bg-current/10 px-1.5 py-0.5 font-mono text-[10px]">{codeLabel(reg.codeLetter)}</span>
                              <StatusBadge label={reg.status} variant={reg.status === 'approved' ? 'green' : reg.status === 'rejected' ? 'danger' : 'gold'} />
                            </div>
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                              {names.length === 0 ? (
                                <span className="text-[11px] opacity-60">{reg.participantIds.length} participant(s) · name not synced yet</span>
                              ) : (
                                names.map((person, index) =>
                                  person ? (
                                    <span
                                      key={`${reg.id}-${person.id}`}
                                      className="inline-flex items-center gap-1 rounded-lg border border-[#F4A629]/25 bg-[#F4A629]/10 px-1.5 py-0.5 text-[11px]"
                                    >
                                      <PersonBadge
                                        person={'photoUrl' in person ? (person as Participant) : undefined}
                                        fallbackName={person.fullName}
                                      />
                                      <span className="font-semibold">{person.fullName}</span>
                                      <span className="font-mono text-[10px] text-[#F4A629]">{person.chestNumber}</span>
                                    </span>
                                  ) : (
                                    <span key={`${reg.id}-${index}`} className="text-[11px] opacity-60">participant name not synced</span>
                                  ),
                                )
                              )}
                            </div>
                          </div>
                        )
                      })
                    )}
                  </div>
                </>
              )
            })()
          ) : (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
              {events.map((ev) => {
                const regs = gatewayRegistrations.filter((reg) => reg.eventId === ev.id)
                const studentCount = regs.reduce((total, reg) => total + (reg.participantIds ?? []).length, 0)
                return (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => setOpenProgramId(ev.id)}
                    className={cn(softCard, 'p-3 text-left transition cursor-pointer hover:border-[#F4A629]/45')}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-lg bg-[#F4A629]/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#F4A629]">
                        {ev.code}
                      </span>
                      <span className={cn('rounded-lg px-1.5 py-0.5 text-[10px] font-bold', regs.length > 0 ? 'bg-emerald-500/15 text-emerald-400' : 'bg-current/10 opacity-60')}>
                        {regs.length > 0 ? `${studentCount} ${studentCount === 1 ? 'student' : 'students'}` : 'no entries'}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-bold leading-snug break-words">{ev.title}</p>
                    <p className="mt-1 text-[10px] opacity-60">
                      {regs.length} of {scopedCollegeIds.size} colleges entered
                    </p>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      ) : collegeFilter === 'all' ? (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
          {collegeRows.length === 0 ? (
            <div className={cn(softCard, 'col-span-full flex flex-col items-center gap-2 px-4 py-10 text-center')}>
              <Users className="h-6 w-6 text-[#F4A629]" />
              <p className="text-sm font-bold">No colleges match this view</p>
              <p className="max-w-xs text-xs leading-relaxed opacity-65">Clear the search or pick a different gateway.</p>
            </div>
          ) : (
            collegeRows.map((row) => {
              const rosterCount = participants.filter((p) => p.collegeId === row.college.id).length
              const progress = progressOf(row.college.id)
              return (
                <button
                  key={row.college.id}
                  type="button"
                  onClick={() => setCollegeFilter(row.college.id)}
                  className={cn(softCard, 'p-3 text-left transition cursor-pointer hover:border-[#F4A629]/45')}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-lg bg-[#F4A629]/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#F4A629]">
                      {row.college.code}
                    </span>
                    <RegistrationStateBadge progress={progress} />
                  </div>
                  <p className="mt-1.5 text-sm font-bold leading-snug break-words">{row.college.name}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px]">
                    <span className="rounded-lg bg-current/10 px-1.5 py-0.5 font-semibold">
                      {gatewayShort(collegeGateway(row.college))}
                    </span>
                    <span className="rounded-lg bg-current/10 px-1.5 py-0.5 font-semibold">
                      {progress.filled} of {progress.target} entries
                    </span>
                    <span className="rounded-lg bg-current/10 px-1.5 py-0.5 font-semibold">
                      {rosterCount} {rosterCount === 1 ? 'student' : 'students'}
                    </span>
                  </div>
                </button>
              )
            })
          )}
        </div>
      ) : viewMode === 'by-college' ? (
        <div className="space-y-4">
          <button
            type="button"
            onClick={() => {
              setCollegeFilter('all')
              setCollegeCategoryFilter('all')
              setOpenStudentId(null)
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 px-3 py-2 text-xs font-bold cursor-pointer hover:bg-white/5"
          >
            ← All colleges
          </button>

          {/* A college opens on its students, not on the program list: each card carries the
              photo (or initials), the name, the chest number, the code letter and the
              programs that student is entered in. */}
          {(() => {
            const college = colleges.find((c) => c.id === collegeFilter)
            if (!college) return null
            // The entries below already carry the age-group filter, so the students follow
            // the same list: with a group picked, a student shows only if they are on one
            // of that group's programs.
            const collegeRegs = collegeRows.find((r) => r.college.id === college.id)?.items ?? []
            const allCollegeRegs = registrations.filter((r) => r.collegeId === college.id)
            const groupCount = (group: 'junior' | 'senior' | 'general') =>
              allCollegeRegs.filter((reg) => eventCategoryGroup(events.find((e) => e.id === reg.eventId)) === group)
                .length
            const roster = participants
              .filter((p) => p.collegeId === college.id)
              .filter(
                (p) =>
                  collegeCategoryFilter === 'all' ||
                  collegeRegs.some((reg) => (reg.participantIds ?? []).includes(p.id)),
              )
              .slice()
              .sort(
                (a, b) =>
                  (a.codeLetter ?? '').localeCompare(b.codeLetter ?? '') || a.fullName.localeCompare(b.fullName),
              )
            // One student's own page: who they are and everything they are entered in.
            const openStudent = openStudentId ? participants.find((p) => p.id === openStudentId) : undefined
            if (openStudent) {
              const theirRegs = allCollegeRegs.filter((reg) => (reg.participantIds ?? []).includes(openStudent.id))
              return (
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => setOpenStudentId(null)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 px-3 py-2 text-xs font-bold cursor-pointer hover:bg-white/5"
                  >
                    ← Students
                  </button>

                  <div className={cn(softCard, 'p-4')}>
                    <div className="flex items-start gap-3">
                      {openStudent.photoUrl ? (
                        <img
                          src={openStudent.photoUrl}
                          alt={openStudent.fullName}
                          className="h-20 w-20 shrink-0 rounded-2xl border border-current/10 object-cover"
                        />
                      ) : (
                        <div className="grid h-20 w-20 shrink-0 place-items-center rounded-2xl bg-[#F4A629]/15 font-heading text-2xl font-extrabold text-[#F4A629]">
                          {studentInitials(openStudent.fullName || openStudent.avatarSeed || '')}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="font-heading text-lg font-extrabold leading-tight break-words">
                          {openStudent.fullName}
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px]">
                          <span className="rounded-md bg-current/10 px-1.5 py-0.5 font-mono font-bold">
                            {openStudent.chestNumber || '—'}
                          </span>
                          {openStudent.codeLetter && (
                            <span className="rounded-md bg-[#6CD2F5]/15 px-1.5 py-0.5 font-mono font-bold text-[#6CD2F5]">
                              {openStudent.codeLetter}
                            </span>
                          )}
                          <span className="rounded-md bg-[#F4A629]/15 px-1.5 py-0.5 font-bold text-[#F4A629]">
                            {AGE_CATEGORY_LABELS[openStudent.ageCategory as keyof typeof AGE_CATEGORY_LABELS] ?? 'General'}
                          </span>
                        </div>
                        <p className="mt-1.5 text-[11px] leading-snug opacity-70">
                          {college.name}
                          {college.code ? ` · ${college.code}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2 text-[11px]">
                      <div className={cn('rounded-xl border p-2', light ? 'border-[#0D0D0D]/10' : 'border-white/10')}>
                        <p className="text-[9px] font-black uppercase tracking-[0.14em] opacity-55">Date of birth</p>
                        <p className="mt-0.5 font-semibold">{openStudent.dob || '—'}</p>
                      </div>
                      <div className={cn('rounded-xl border p-2', light ? 'border-[#0D0D0D]/10' : 'border-white/10')}>
                        <p className="text-[9px] font-black uppercase tracking-[0.14em] opacity-55">Course</p>
                        <p className="mt-0.5 font-semibold">{openStudent.course || '—'}</p>
                      </div>
                      <div className={cn('rounded-xl border p-2', light ? 'border-[#0D0D0D]/10' : 'border-white/10')}>
                        <p className="text-[9px] font-black uppercase tracking-[0.14em] opacity-55">Programs</p>
                        <p className="mt-0.5 font-semibold">{theirRegs.length}</p>
                      </div>
                      <div className={cn('rounded-xl border p-2', light ? 'border-[#0D0D0D]/10' : 'border-white/10')}>
                        <p className="text-[9px] font-black uppercase tracking-[0.14em] opacity-55">Scores</p>
                        <p className="mt-0.5 font-semibold">
                          {theirRegs.filter((reg) => scores.some((sc) => sc.registrationId === reg.id)).length}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className={cn(softCard, 'space-y-1.5 p-3')}>
                    <p className="text-[10px] font-black uppercase tracking-[0.18em] opacity-60">
                      Programs ({theirRegs.length})
                    </p>
                    {theirRegs.length === 0 ? (
                      <p className="text-[11px] opacity-55">Not entered in any program yet.</p>
                    ) : (
                      theirRegs.map((reg) => {
                        const ev = events.find((e) => e.id === reg.eventId)
                        const team = (reg.participantIds ?? []).length > 1
                        const score = scores.find((sc) => sc.registrationId === reg.id)
                        return (
                          <div
                            key={reg.id}
                            className={cn(
                              'rounded-xl border p-2.5',
                              light ? 'border-[#0D0D0D]/10 bg-slate-50' : 'border-white/10 bg-white/[0.03]',
                            )}
                          >
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-[11px] font-bold text-[#F4A629]">{ev?.code ?? 'PROG'}</span>
                              <span className="min-w-0 text-xs font-semibold">{ev?.title ?? 'Unknown program'}</span>
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
                              <span className="rounded-md bg-current/10 px-1.5 py-0.5 font-mono font-bold">
                                {team ? 'group' : codeLabel(reg.codeLetter)}
                              </span>
                              {team && codeText(reg.codeLetter) && (
                                <span className="rounded-md bg-current/10 px-1.5 py-0.5 font-mono font-bold opacity-70">
                                  entry {codeText(reg.codeLetter)}
                                </span>
                              )}
                              {score ? (
                                <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 font-bold text-emerald-400">
                                  Score {score.totalScore}
                                  {score.grade ? ` · ${score.grade}` : ''}
                                  {score.position ? ` · ${rankLabel(score.position)}` : ''}
                                  {score.status ? ` · ${score.status}` : ''}
                                </span>
                              ) : (
                                <span className="rounded-md bg-current/10 px-1.5 py-0.5 font-semibold opacity-60">
                                  Not scored yet
                                </span>
                              )}
                            </div>
                            <div className="mt-1.5 flex items-center justify-end gap-1.5 border-t border-current/10 pt-1.5">
                              <button
                                type="button"
                                onClick={() => setEditingRegId(reg.id)}
                                aria-label={`Edit the ${ev?.title ?? 'program'} entry`}
                                className={cn(
                                  'inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-bold cursor-pointer',
                                  light ? 'border-[#0D0D0D]/15 hover:bg-[#0D0D0D]/5' : 'border-white/15 hover:bg-white/5',
                                )}
                              >
                                <Pencil className="h-3 w-3" /> Edit
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setPendingDeleteReg({
                                    id: reg.id,
                                    label: `${ev?.code ?? ''} ${ev?.title ?? 'Entry'} — ${reg.participantIds.length} artist${reg.participantIds.length === 1 ? '' : 's'}`,
                                  })
                                }
                                aria-label={`Delete the ${ev?.title ?? 'program'} entry`}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#E45231]/40 bg-[#E45231]/10 px-2 py-1 text-[10px] font-bold text-[#E45231] cursor-pointer hover:bg-[#E45231]/20"
                              >
                                <Trash2 className="h-3 w-3" /> Delete
                              </button>
                            </div>
                          </div>
                        )
                      })
                    )}
                  </div>
                </div>
              )
            }

            return (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[10px] font-black uppercase tracking-[0.18em] opacity-60">
                    Students ({roster.length})
                  </p>
                  <p className="text-[10px] opacity-50">
                    {collegeRegs.length} {collegeRegs.length === 1 ? 'entry' : 'entries'} across the roster
                  </p>
                </div>

                {/* Senior / Junior / General: the program's own age group. General is always
                    offered, even when no program on this college uses it yet. */}
                <div className="flex flex-wrap gap-1.5">
                  {([
                    { id: 'all' as const, label: `All (${allCollegeRegs.length})` },
                    { id: 'senior' as const, label: `Senior (${groupCount('senior')})` },
                    { id: 'junior' as const, label: `Junior (${groupCount('junior')})` },
                    { id: 'general' as const, label: `General (${groupCount('general')})` },
                  ]).map((chip) => (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setCollegeCategoryFilter(chip.id)}
                      className={cn(
                        'rounded-full px-3 py-1.5 text-[11px] font-bold transition cursor-pointer',
                        collegeCategoryFilter === chip.id
                          ? 'bg-[#6CD2F5] text-[#0D0D0D] shadow'
                          : light
                            ? 'border border-[#0D0D0D]/12 text-[#0D0D0D]/70 hover:bg-[#0D0D0D]/5'
                            : 'border border-white/15 text-[#F5F2EA]/70 hover:bg-white/5',
                      )}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
                {roster.length === 0 ? (
                  <div className={cn(softCard, 'px-4 py-6 text-center text-xs opacity-60')}>
                    No students on this college&apos;s roster yet.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
                    {roster.map((person) => {
                      const theirRegs = collegeRegs.filter((reg) => (reg.participantIds ?? []).includes(person.id))
                      return (
                        <button
                          key={person.id}
                          type="button"
                          onClick={() => setOpenStudentId(person.id)}
                          className={cn(softCard, 'p-3 text-left transition cursor-pointer hover:border-[#F4A629]/45')}
                          aria-label={`Open ${person.fullName}`}
                        >
                          <div className="flex items-start gap-3">
                            {person.photoUrl ? (
                              <img
                                src={person.photoUrl}
                                alt={person.fullName}
                                className="h-14 w-14 shrink-0 rounded-2xl border border-current/10 object-cover"
                              />
                            ) : (
                              <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-[#F4A629]/15 font-heading text-lg font-extrabold text-[#F4A629]">
                                {studentInitials(person.fullName || person.avatarSeed || '')}
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="font-heading text-[15px] font-extrabold leading-tight break-words">
                                {person.fullName}
                              </p>
                              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px]">
                                <span className="rounded-md bg-current/10 px-1.5 py-0.5 font-mono font-bold">
                                  {person.chestNumber || '—'}
                                </span>
                                {person.codeLetter && (
                                  <span className="rounded-md bg-[#6CD2F5]/15 px-1.5 py-0.5 font-mono font-bold text-[#6CD2F5]">
                                    {person.codeLetter}
                                  </span>
                                )}
                                {person.course && (
                                  <span className="rounded-md bg-current/10 px-1.5 py-0.5 font-semibold opacity-70">
                                    {person.course}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          <div className="mt-2 space-y-1">
                            {theirRegs.length === 0 ? (
                              <p className="text-[11px] opacity-55">Not entered in any program yet.</p>
                            ) : (
                              theirRegs.map((reg) => {
                                const ev = events.find((e) => e.id === reg.eventId)
                                const team = (reg.participantIds ?? []).length > 1
                                return (
                                  <div
                                    key={reg.id}
                                    className="flex items-center justify-between gap-2 rounded-lg bg-current/[0.05] px-2 py-1"
                                  >
                                    <span className="min-w-0 truncate text-[11px] font-semibold">
                                      <span className="font-mono text-[#F4A629]">{ev?.code ?? 'PROG'}</span>
                                      {' · '}
                                      {ev?.title ?? 'Unknown program'}
                                    </span>
                                    <span className="shrink-0 font-mono text-[10px] font-bold opacity-70">
                                      {team ? 'group' : codeLabel(reg.codeLetter)}
                                    </span>
                                  </div>
                                )
                              })
                            )}
                          </div>
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })()}
          {!openStudentId && (<>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={() => {
                  // The pack follows the tab he is on: on Gateway 1's tab it opens on
                  // Gateway 1, on All gateways it opens on all three.
                  setPrintGateway(gatewayFilter)
                  setPrintOpen(true)
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-[#F4A629]/45 px-4 py-2.5 text-xs font-bold text-[#F4A629] transition hover:bg-[#F4A629]/10 cursor-pointer"
              >
                <FileDown className="h-3.5 w-3.5" /> Print forms
              </button>
              <button
                type="button"
                onClick={exportCollegeWiseCsv}
                className={cn(
                  'inline-flex items-center justify-center gap-1.5 rounded-2xl border px-4 py-2.5 text-xs font-bold transition cursor-pointer',
                  light
                    ? 'border-[#0D0D0D]/15 hover:bg-[#0D0D0D]/5'
                    : 'border-white/15 hover:bg-white/5',
                )}
              >
                <Download className="h-3.5 w-3.5" /> Export CSV
              </button>
              <button
                type="button"
                onClick={exportCollegeWisePdf}
                className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#F4A629] px-4 py-2.5 text-xs font-extrabold text-[#0D0D0D] transition hover:brightness-105 cursor-pointer"
              >
                <FileDown className="h-3.5 w-3.5" /> Export PDF
              </button>
            </div>
          </div>

          {collegeRows.length === 0 ? (
            <div className={cn(softCard, 'flex flex-col items-center gap-2 px-4 py-10 text-center')}>
              <Users className="h-6 w-6 text-[#F4A629]" />
              <p className="text-sm font-bold">No colleges match this view</p>
              <p className="max-w-xs text-xs leading-relaxed opacity-65">
                Clear the search or pick a different gateway to see the full list.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {collegeRows.map((row) => {
                const progress = progressOf(row.college.id)
                // The list itself follows the entries on screen; the badge follows the
                // gateway's full program list.
                const hasEntries = row.items.length > 0
                return (
                  <div key={row.college.id} className={cn(softCard, 'p-3.5 sm:p-4')}>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-lg bg-[#F4A629]/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#F4A629]">
                            {row.college.code}
                          </span>
                          <span className="text-[10px] font-semibold opacity-55">
                            {gatewayShort(collegeGateway(row.college))}
                          </span>
                          <RegistrationStateBadge progress={progress} />
                        </div>
                        <p className="mt-1 text-sm font-bold leading-snug break-words">{row.college.name}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                        <span className="rounded-lg bg-current/10 px-1.5 py-0.5 font-semibold">
                          {progress.filled} of {progress.target} entries
                        </span>
                        <span className="rounded-lg bg-current/10 px-1.5 py-0.5 font-semibold">
                          {participants.filter((p) => p.collegeId === row.college.id).length}{' '}
                          {participants.filter((p) => p.collegeId === row.college.id).length === 1 ? 'student' : 'students'}
                        </span>
                        <span className="rounded-lg bg-current/10 px-1.5 py-0.5 font-semibold opacity-70">
                          {hasEntries ? `Last ${formatSubmitTime(row.lastSubmit)}` : 'Nothing submitted'}
                        </span>
                      </div>
                    </div>

                    {hasEntries ? (
                      <div className="mt-2.5 space-y-1.5">
                        {row.items.map((reg) => {
                          const ev = events.find((e) => e.id === reg.eventId)
                          const regParticipants = reg.participantIds
                            .map((pid) => entryPerson(reg, pid, participants))
                            .filter((p): p is EntryPerson => Boolean(p))
                          return (
                            <div
                              key={reg.id}
                              className={cn(
                                'rounded-xl border p-2.5',
                                light ? 'border-[#0D0D0D]/10 bg-slate-50' : 'border-white/10 bg-white/[0.03]',
                              )}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                                  <span className="font-mono text-[11px] font-bold text-[#F4A629]">
                                    {ev?.code ?? 'PROG'}
                                  </span>
                                  <span className="text-xs font-semibold">{ev?.title ?? 'Unknown event'}</span>
                                  <span className="rounded-md bg-current/10 px-1.5 py-0.5 font-mono text-[10px]">
                                    {codeLabel(reg.codeLetter)}
                                  </span>
                                  <StatusBadge
                                    label={reg.status}
                                    variant={
                                      reg.status === 'approved' ? 'green' : reg.status === 'rejected' ? 'danger' : 'gold'
                                    }
                                  />
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => openEdit(reg)}
                                    className="inline-flex items-center gap-1 rounded-lg border border-[#F4A629]/40 px-2 py-1 text-[10px] font-semibold text-[#F4A629] cursor-pointer"
                                    aria-label={`Edit registration ${reg.codeLetter}`}
                                  >
                                    <Pencil className="h-3 w-3" /> Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setPendingDeleteReg({ id: reg.id, label: `${ev?.code ?? 'Entry'} ${ev?.title ?? ''}${codeSuffix(reg.codeLetter)}` })}
                                    className="rounded-lg p-1 text-[#FF6B4A] transition hover:bg-[#FF6B4A]/10 cursor-pointer"
                                    aria-label="Delete registration"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>
                              <div className="mt-1.5 flex flex-wrap gap-1.5">
                                {regParticipants.length > 0 ? (
                                  regParticipants.map((p) => (
                                    <span
                                      key={p!.id}
                                      className="inline-flex items-center gap-1 rounded-lg border border-[#F4A629]/25 bg-[#F4A629]/10 px-1.5 py-0.5 text-[11px]"
                                    >
                                      <PersonBadge person={participants.find((x) => x.id === p!.id)} fallbackName={p!.fullName} />
                                      <span className="font-semibold">{p!.fullName}</span>
                                      <span className="font-mono text-[10px] text-[#F4A629]">{p!.chestNumber}</span>
                                    </span>
                                  ))
                                ) : (
                                  <span className="text-[11px] opacity-60">
                                    {reg.participantIds.length} participant(s) · name not synced yet
                                  </span>
                                )}
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    ) : (
                      <p className="mt-2 text-[11px] opacity-55">
                        No entries yet. The roster has{' '}
                        {participants.filter((p) => p.collegeId === row.college.id).length} member(s) ready to enter.
                      </p>
                    )}

                  </div>
                )
              })}
            </div>
          )}
          </>)}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredRegs.map((reg) => {
            const ev = events.find((e) => e.id === reg.eventId)
            const col = colleges.find((c) => c.id === reg.collegeId)
            const gw = reg.gateway || col?.district || 'Gateway'
            const regParticipants = reg.participantIds
              .map((pid) => entryPerson(reg, pid, participants))
              .filter((p): p is EntryPerson => Boolean(p))
            return (
              <div
                key={reg.id}
                className={cn(
                  'rounded-2xl border p-5 flex flex-wrap items-start justify-between gap-4',
                  light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#131216] border-white/[0.08]'
                )}
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-[#F4A629]">{codeLabel(reg.codeLetter)}</span>
                    <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-slate-300">{gw}</span>
                    <StatusBadge label={reg.status} variant={reg.status === 'approved' ? 'green' : reg.status === 'rejected' ? 'danger' : 'gold'} />
                  </div>
                  <p className="font-heading font-semibold text-base">
                    {ev?.code ? `${ev.code} — ` : ''}{ev?.title}
                  </p>
                  <p className="text-xs opacity-70">
                    {col?.code ? `${col.code} • ` : ''}{col?.name} • Docs: {reg.uploadedFiles.join(', ') || 'None'}
                  </p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {regParticipants.length > 0 ? (
                      regParticipants.map((p) => (
                        <span
                          key={p!.id}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#F4A629]/10 border border-[#F4A629]/25 px-2.5 py-1 text-xs"
                        >
                          <span className="font-semibold">{p!.fullName}</span>
                          <span className="font-mono text-[11px] text-[#F4A629]">({p!.chestNumber})</span>
                        </span>
                      ))
                    ) : (
                      <span className="text-xs opacity-60">
                        {reg.participantIds.length} participant(s) · name not synced yet
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(reg)}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#F4A629]/40 text-[#F4A629] px-3 py-1.5 text-xs font-semibold cursor-pointer"
                    aria-label={`Edit registration ${reg.codeLetter}`}
                  >
                    <Pencil className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingDeleteReg({ id: reg.id, label: `${ev?.code ?? 'Entry'} ${ev?.title ?? ''}${codeSuffix(reg.codeLetter)}` })}
                    className="rounded-xl bg-white/5 hover:bg-rose-500/20 text-rose-400 px-2.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    aria-label="Delete registration"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {assignLettersOpen && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" role="dialog" aria-modal="true">
          <div
            className={cn(
              'w-full max-w-md space-y-3 rounded-2xl border p-5',
              light ? 'border-[#0D0D0D]/12 bg-white' : 'border-white/10 bg-[#131216]',
            )}
          >
            <p className="text-[10px] font-black uppercase tracking-[0.18em] opacity-60">Renumber code letters</p>
            <p className="font-heading text-base font-extrabold">One series, gateway by gateway</p>
            <p className="text-xs leading-relaxed opacity-75">
              Gateway 1 is numbered first from HFZ001, Gateway 2 carries on from where Gateway 1 ended, and Gateway 3
              after that. Every letter in the row is cleared first, old letters like T11 included, then every student
              gets a fresh one, so the series has no gaps and no repeats.
            </p>

            <div className="space-y-1.5">
              {codeRenumber.blocks.map((block) => (
                <div
                  key={block.gateway}
                  className={cn('rounded-xl border px-3 py-2', light ? 'border-[#0D0D0D]/10' : 'border-white/10')}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-xs font-bold">{block.gateway}</p>
                    <p className="font-heading text-sm font-extrabold">
                      {block.from} – {block.to}
                    </p>
                  </div>
                  <p className="mt-0.5 text-[10px] leading-relaxed opacity-60">
                    {block.count} student{block.count === 1 ? '' : 's'} · {block.firstCollege} → {block.lastCollege}
                  </p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              {[
                { label: 'Students', value: codeRenumber.total },
                { label: 'From', value: codeRenumber.blocks[0]?.from ?? '-' },
                { label: 'To', value: codeRenumber.blocks[codeRenumber.blocks.length - 1]?.to ?? '-' },
              ].map((box) => (
                <div
                  key={box.label}
                  className={cn('rounded-xl border p-2', light ? 'border-[#0D0D0D]/10' : 'border-white/10')}
                >
                  <p className="text-[9px] font-black uppercase tracking-[0.14em] opacity-55">{box.label}</p>
                  <p className="mt-0.5 font-heading text-lg font-extrabold">{box.value}</p>
                </div>
              ))}
            </div>

            <p className="rounded-xl border border-[#F4A629]/45 bg-[#F4A629]/10 px-3 py-2 text-[11px] leading-relaxed text-[#F4A629]">
              {codeRenumber.total === 0
                ? 'There are no students to number yet. Nothing will change.'
                : `${codeRenumber.total} student${codeRenumber.total === 1 ? '' : 's'} will be renumbered ${codeRenumber.blocks[0]?.from ?? ''} to ${codeRenumber.blocks[codeRenumber.blocks.length - 1]?.to ?? ''}. ${codeRenumber.existing} old letter${codeRenumber.existing === 1 ? '' : 's'} will be cleared first. Entries and scores follow their student, and the whole fest is saved in one write, so the row is never half-numbered.`}
            </p>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setAssignLettersOpen(false)}
                className={cn(
                  'rounded-xl border px-3.5 py-2 text-xs font-bold cursor-pointer',
                  light ? 'border-[#0D0D0D]/15 hover:bg-[#0D0D0D]/5' : 'border-white/15 hover:bg-white/5',
                )}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const result = renumberCodeLetters()
                  setAssignLettersOpen(false)
                  showToast(
                    result.total === 0
                      ? 'No students to number yet'
                      : `${result.total} students renumbered: ${result.blocks
                          .map((block) => `${gatewayShort(block.gateway)} ${block.from}-${block.to}`)
                          .join(', ')}${result.cleared > 0 ? ` · ${result.cleared} old letter${result.cleared === 1 ? '' : 's'} cleared` : ''}`,
                  )
                }}
                className="rounded-xl bg-[#F4A629] px-3.5 py-2 text-xs font-extrabold text-[#0D0D0D] cursor-pointer hover:brightness-105"
              >
                Renumber everyone
              </button>
            </div>
          </div>
        </div>
      )}

      {renumberGatewayOpen && gatewayRenumber ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" role="dialog" aria-modal="true">
          <div
            className={cn(
              'w-full max-w-md space-y-3 rounded-2xl border p-5',
              light ? 'border-[#0D0D0D]/12 bg-white' : 'border-white/10 bg-[#131216]',
            )}
          >
            <p className="text-[10px] font-black uppercase tracking-[0.18em] opacity-60">Renumber one gateway</p>
            <p className="font-heading text-base font-extrabold">
              Renumber {gatewayShort(gatewayRenumber.gateway)}
            </p>
            <p className="text-xs leading-relaxed opacity-75">
              Only the students of {gatewayShort(gatewayRenumber.gateway)} are numbered, college by college and chest
              number by chest number. They start at HFZ{String(gatewayRenumber.highestInUse + 1).padStart(3, '0')},
              the number after the highest one in use anywhere today, so a number someone already holds can never be
              taken. Gateway 1 is not touched.
            </p>

            <div className="grid grid-cols-3 gap-2 text-center">
              {[
                { label: 'Students', value: gatewayRenumber.total },
                { label: 'From', value: gatewayRenumber.firstNumber || '-' },
                { label: 'To', value: gatewayRenumber.lastNumber || '-' },
              ].map((box) => (
                <div
                  key={box.label}
                  className={cn('rounded-xl border p-2', light ? 'border-[#0D0D0D]/10' : 'border-white/10')}
                >
                  <p className="text-[9px] font-black uppercase tracking-[0.14em] opacity-55">{box.label}</p>
                  <p className="mt-0.5 font-heading text-lg font-extrabold">{box.value}</p>
                </div>
              ))}
            </div>

            <p className="rounded-xl border border-[#F4A629]/45 bg-[#F4A629]/10 px-3 py-2 text-[11px] leading-relaxed text-[#F4A629]">
              {gatewayRenumber.total === 0
                ? 'There are no students in this gateway yet. Nothing will change.'
                : `${gatewayRenumber.firstTime} student${gatewayRenumber.firstTime === 1 ? '' : 's'} get a number for the first time, and ${gatewayRenumber.replaced} number${gatewayRenumber.replaced === 1 ? '' : 's'} already held will change. Their entries and scores follow their student, and the whole fest is saved in one write.`}
            </p>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setRenumberGatewayOpen(null)}
                className={cn(
                  'rounded-xl border px-3.5 py-2 text-xs font-bold cursor-pointer',
                  light ? 'border-[#0D0D0D]/15 hover:bg-[#0D0D0D]/5' : 'border-white/15 hover:bg-white/5',
                )}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={gatewayRenumber.total === 0}
                onClick={() => {
                  const gateway = gatewayRenumber.gateway
                  const result = renumberGatewayCodeLetters(gateway)
                  setRenumberGatewayOpen(null)
                  showToast(
                    result.total === 0
                      ? `No students in ${gatewayShort(gateway)} to number yet`
                      : `${gatewayShort(gateway)} renumbered: ${result.firstNumber}-${result.lastNumber} for ${result.total} students${result.cleared > 0 ? ` · ${result.cleared} old number${result.cleared === 1 ? '' : 's'} replaced` : ''}`,
                  )
                }}
                className="rounded-xl bg-[#F4A629] px-3.5 py-2 text-xs font-extrabold text-[#0D0D0D] cursor-pointer hover:brightness-105 disabled:opacity-40"
              >
                Renumber {gatewayShort(gatewayRenumber.gateway)}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {(() => {
        const editingReg = editingRegId ? registrations.find((r) => r.id === editingRegId) : undefined
        if (!editingReg) return null
        return (
          <EditEntryModal
            open
            light={light}
            registration={editingReg}
            roster={participants.filter((p) => p.collegeId === editingReg.collegeId)}
            registrations={registrations}
            events={events}
            limits={participationLimits}
            allowEventChange
            onCancel={() => setEditingRegId(null)}
            onSave={async (patch) => {
              const captain = participants.find((p) => p.id === patch.captainId)
              updateRegistration(editingReg.id, {
                eventId: patch.eventId ?? editingReg.eventId,
                participantIds: patch.participantIds,
                captainId: patch.captainId,
                teamName: patch.teamName || undefined,
                ...(captain?.codeLetter ? { codeLetter: captain.codeLetter.trim().toUpperCase() } : {}),
              })
              setEditingRegId(null)
              showToast('Entry updated')
              return { ok: true }
            }}
          />
        )
      })()}

      <ConfirmDelete
        open={Boolean(pendingDeleteReg)}
        title="Delete this entry?"
        what={pendingDeleteReg ? `${pendingDeleteReg.label} will be removed.` : ''}
        detail="The college's slot for that item and its code letter are freed, and the students on it are not deleted."
        confirmLabel="Delete entry"
        light={light}
        onCancel={() => setPendingDeleteReg(null)}
        onConfirm={() => {
          if (pendingDeleteReg) deleteRegistration(pendingDeleteReg.id)
          setPendingDeleteReg(null)
        }}
      />

      <Modal
        open={printOpen}
        onClose={() => setPrintOpen(false)}
        title="Print forms"
        subtitle="A tabulation sheet and a stage slip for each item, each headed with its stage, A4 portrait, ruled for a pen."
        light={light}
        maxWidth="max-w-lg"
        sheetOnMobile
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setPrintOpen(false)}
              className="w-full rounded-2xl border border-current/20 px-5 py-3 text-sm font-bold transition hover:bg-current/5 cursor-pointer sm:w-auto"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={exportPrintForms}
              disabled={printBusy}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-2xl bg-[#F4A629] px-5 py-3 text-sm font-extrabold text-[#0D0D0D] transition hover:brightness-105 cursor-pointer disabled:opacity-50 sm:w-auto"
            >
              <FileDown className="h-4 w-4" /> {printBusy ? 'Building PDF...' : 'Download PDF'}
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <p className="text-[10px] font-black uppercase tracking-[0.18em] opacity-60">Session</p>
            <div className="flex flex-wrap gap-2">
              {(['all', ...GATEWAYS] as string[]).map((gateway) => (
                <button
                  key={gateway}
                  type="button"
                  onClick={() => setPrintGateway(gateway)}
                  className={cn(
                    'rounded-full px-3.5 py-1.5 text-xs font-bold transition cursor-pointer',
                    printGateway === gateway
                      ? 'bg-[#F4A629] text-[#0D0D0D] shadow'
                      : light
                        ? 'border border-[#0D0D0D]/12 text-[#0D0D0D]/70 hover:bg-[#0D0D0D]/5'
                        : 'border border-white/15 text-[#F5F2EA]/70 hover:bg-white/5',
                  )}
                >
                  {gateway === 'all' ? 'All gateways' : gatewayShort(gateway)}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="text-[10px] font-black uppercase tracking-[0.18em] opacity-60">Item</p>
            <CustomSelect
              value={printEventId}
              onChange={setPrintEventId}
              ariaLabel="Choose the item to print"
              options={[
                { value: 'all', label: `All items (${events.length})` },
                ...events.map((ev) => ({ value: ev.id, label: `${ev.code} — ${ev.title}`, badge: ev.participationType })),
              ]}
            />
          </div>

          <div className={cn(softCard, 'space-y-1.5 p-3 text-[11px] leading-relaxed opacity-80')}>
            <p className="font-bold">Each item prints two pages, headed with the gateway and the stage it runs on:</p>
            <p>Tabulation sheet with S.NO, L.NO, chest number, the three judge marks, total, grade, rank and point, then the judges block with name, phone and sign, the date and the stage manager line.</p>
            <p>Stage slip with the stage it belongs to, then code number, chest number, name and college, and blank ABSENT/PRESENT and remarks columns, then the stage controller line.</p>
            <p>Marks, grades, ranks and points are printed where the app has them; the rest is left blank for the desk to fill by hand.</p>
          </div>
        </div>
      </Modal>

      <Modal
        open={Boolean(editingReg)}
        onClose={closeEdit}
        title="Edit registration"
        subtitle={
          editingReg
            ? `${colleges.find((c) => c.id === editingReg.collegeId)?.name ?? 'College'} • ${codeLabel(editingReg.codeLetter)}`
            : undefined
        }
        light={light}
      >
        {editingReg && (
          <div className="space-y-4">
            <div>
              <label className="text-xs font-semibold block mb-1.5">Event</label>
              <select
                value={editEventId}
                onChange={(e) => {
                  setEditEventId(e.target.value)
                  setEditError(null)
                }}
                className="w-full rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm"
              >
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id} className="text-black">
                    {ev.code} — {ev.title} ({ev.ageCategories.join('/')})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold block mb-1.5">
                Artists ({editParticipantIds.length}/{editMaxMembers})
              </label>
              <div className="max-h-56 space-y-1.5 overflow-y-auto rounded-xl border border-current/15 p-2">
                {editCollegeParticipants.length === 0 && (
                  <p className="text-xs opacity-70 p-2">No participants registered for this college yet.</p>
                )}
                {editCollegeParticipants.map((p) => {
                  const selected = editParticipantIds.includes(p.id)
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => toggleEditParticipant(p.id)}
                      className={cn(
                        'flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs cursor-pointer',
                        selected ? 'border border-[#F4A629]/40 text-[#F4A629]' : 'hover:bg-current/5',
                      )}
                    >
                      <span className="min-w-0 truncate">
                        {p.fullName} • Chest {p.chestNumber} • {AGE_CATEGORY_LABELS[p.ageCategory as keyof typeof AGE_CATEGORY_LABELS] ?? 'Outside the cut-off'}
                      </span>
                      <span className="shrink-0 font-semibold">{selected ? 'Selected' : 'Add'}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold block mb-1.5">Captain (submitter)</label>
                <select
                  value={editCaptainId}
                  onChange={(e) => setEditCaptainId(e.target.value)}
                  className="w-full rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm"
                >
                  <option value="" className="text-black">No captain</option>
                  {editParticipantIds.map((pid) => {
                    const p = participants.find((x) => x.id === pid)
                    return (
                      <option key={pid} value={pid} className="text-black">
                        {p?.fullName ?? pid}
                      </option>
                    )
                  })}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1.5">Code letter</label>
                <input
                  type="text"
                  value={editCodeLetter}
                  onChange={(e) => setEditCodeLetter(e.target.value)}
                  className="w-full rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm"
                />
              </div>
            </div>

            {editEvent && editEvent.participationType !== 'individual' && (
              <div>
                <label className="text-xs font-semibold block mb-1.5">Team name</label>
                <input
                  type="text"
                  value={editTeamName}
                  onChange={(e) => setEditTeamName(e.target.value)}
                  placeholder="Optional team name"
                  className="w-full rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm"
                />
              </div>
            )}

            {editError && <p className="text-xs font-semibold text-rose-400">{editError}</p>}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={closeEdit}
                className="rounded-xl border border-current/20 px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveEdit}
                className="rounded-xl bg-[#38BDF8] text-[#111015] px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Save changes
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
