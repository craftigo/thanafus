import React, { useMemo, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { motion } from 'motion/react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Download,
  FileDown,
  Lightbulb,
  Lock,
  Pencil,
  Plus,
  Search,
  Share2,
  Sparkles,
  Trash2,
  Unlock,
  Users,
} from 'lucide-react'
import { useFestStore } from '@/store/useFestStore'
import { AGE_CATEGORY_LABELS } from '@/config/ageCategories'
import { adminSetCredential, adminSetLeaderPassword } from '@/lib/supabaseAuth'
import type { College, EventItem, EventSection, Participant, Registration } from '@/types'
import { SECTION_LABELS, SECTIONS, eventSection } from '@/utils/eventSection'
import { DataTable, type DataTableColumn } from '@/components/ui/DataTable'
import { Modal } from '@/components/ui/Modal'
import { CustomSelect } from '@/components/ui/CustomSelect'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { cn } from '@/utils/cn'
import { GATEWAYS, collegeGateway, gatewayOrder, gatewayShort } from '@/utils/gateways'
import { downloadCsvFile } from '@/utils/export'
import { buildTablePdf, downloadBlob, type PdfTableSection } from '@/utils/schedulePdf'
import { buildPrintFormsPdf, type PrintFormSheet } from '@/utils/printFormsPdf'
import { ConfirmDelete } from '@/components/ui/ConfirmDelete'

type EntryPerson = { id: string; fullName: string; chestNumber: string }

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

export const AdminDashboardPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const colleges = useFestStore((s) => s.colleges)
  const participants = useFestStore((s) => s.participants)
  const events = useFestStore((s) => s.events)
  const registrations = useFestStore((s) => s.registrations)
  const appeals = useFestStore((s) => s.appeals)
  const getScheduleConflicts = useFestStore((s) => s.getScheduleConflicts)
  const showToast = useFestStore((s) => s.showToast)
  const conflicts = getScheduleConflicts()

  const [activeTab, setActiveTab] = useState<'overview' | 'reports' | 'optimization' | 'insights'>('overview')

  const pendingRegs = registrations.filter((r) => r.status === 'pending').length
  const publishedEvents = events.filter((e) => e.resultsPublished).length
  const stageCount = events.filter((e) => e.stageType === 'stage').length
  const offStageCount = events.filter((e) => e.stageType === 'off_stage').length

  const gw1 = colleges.filter((c) => c.district.includes('Gateway 1')).length
  const gw2 = colleges.filter((c) => c.district.includes('Gateway 2')).length
  const gw3 = colleges.filter((c) => c.district.includes('Gateway 3')).length

  const juniorCount = events.filter((e) => e.ageCategories.includes('junior')).length
  const seniorCount = events.filter((e) => e.ageCategories.includes('senior')).length
  const generalCount = events.filter((e) => e.ageCategories.includes('general')).length

  const areaData = useMemo(
    () => [
      { label: 'GW 1', colleges: gw1, events: juniorCount },
      { label: 'GW 2', colleges: gw2, events: seniorCount },
      { label: 'GW 3', colleges: gw3, events: generalCount },
      { label: 'Finale', colleges: Math.min(9, colleges.length), events: events.length },
    ],
    [gw1, gw2, gw3, juniorCount, seniorCount, generalCount, colleges.length, events.length]
  )

  const pieData = useMemo(
    () => [
      { name: 'Junior (11)', value: juniorCount || 11, color: '#1D9FD8' },
      { name: 'Senior (10)', value: seniorCount || 10, color: '#1E2A78' },
      { name: 'General (7)', value: generalCount || 7, color: '#E85432' },
    ],
    [juniorCount, seniorCount, generalCount]
  )

  const readinessPct = Math.min(
    100,
    Math.round(
      ((colleges.length > 0 ? 35 : 0) +
        (events.length > 0 ? 35 : 0) +
        (participants.length > 0 ? 15 : 0) +
        (publishedEvents > 0 ? 15 : 0))
    )
  )
  const filledArc = Math.round((readinessPct / 100) * 16)

  const cardClass = cn(
    'rounded-2xl border p-5 transition-all',
    light ? 'bg-white border-slate-200 shadow-sm' : 'bg-[#0C101D] border-white/[0.08] shadow-xl'
  )

  return (
    <div className="space-y-5">
      {/* Top Pill Tabs + Share Report (matching reference Bento UI) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-xl sm:text-2xl font-extrabold tracking-tight">
            THANAFUS 7.0 Analytics Overview
          </h1>
          <p className="text-xs opacity-60">Co-ordination of Darussalam Islamic Colleges • 2026–27</p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 rounded-full bg-white/[0.05] border border-white/10 p-1">
          {(['overview', 'reports', 'optimization', 'insights'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setActiveTab(t)}
              className={cn(
                'px-3.5 py-1.5 rounded-full text-xs font-bold capitalize transition cursor-pointer',
                activeTab === t ? 'bg-white text-[#090D1F] shadow' : 'text-slate-300 hover:text-white'
              )}
            >
              {t}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => showToast('THANAFUS 7.0 live snapshot ready to share!')}
          className="rounded-xl bg-gradient-to-r from-[#1E2A78] via-[#1D9FD8] to-[#E85432] text-white px-4 py-2 text-xs font-extrabold inline-flex items-center gap-1.5 shadow cursor-pointer"
        >
          <Share2 className="w-3.5 h-3.5" /> Share Report
        </button>
      </div>

      {conflicts.length > 0 && (
        <div className="rounded-2xl border border-[#E85432]/50 bg-[#E85432]/15 p-3.5 flex items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 text-[#E85432] shrink-0" />
            <span>{conflicts.length} schedule conflict(s) detected.</span>
          </div>
          <Link to="/admin/schedule-manager" className="font-bold underline shrink-0">
            Resolve →
          </Link>
        </div>
      )}

      {activeTab === 'overview' && (
        <>
      {/* BENTO GRID ROW 1 & 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left 8 cols: 3 KPIs + Area Line Chart + Segmented Comparison */}
        <div className="lg:col-span-8 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              { label: 'Affiliated Colleges', val: colleges.length, badge: 'CDIC', to: '/admin/colleges', positive: true },
              { label: 'Official Programs', val: events.length, badge: '28 Rules', to: '/admin/events', positive: true },
              { label: 'Active Entries', val: registrations.length, badge: `${pendingRegs} Pending`, to: '/admin/registrations', positive: pendingRegs === 0 },
            ].map((kpi, idx) => (
              <motion.div
                key={kpi.label}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.05 }}
                whileHover={{ y: -3 }}
                className={cardClass}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-400 font-medium">{kpi.label}</span>
                  <Link
                    to={kpi.to}
                    className="w-7 h-7 rounded-full border border-white/15 flex items-center justify-center text-slate-300 hover:bg-white/10"
                  >
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
                <div className="flex items-center gap-3 mt-4">
                  <span className="font-display text-3xl sm:text-4xl font-black">{kpi.val}</span>
                  <span
                    className={cn(
                      'px-2.5 py-0.5 rounded-full text-[11px] font-extrabold',
                      kpi.positive ? 'bg-emerald-500/20 text-emerald-400' : 'bg-[#E85432]/20 text-[#E85432]'
                    )}
                  >
                    {kpi.badge}
                  </span>
                </div>
              </motion.div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            {/* Glowing Area Line Chart */}
            <div className={cn(cardClass, 'md:col-span-7')}>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-bold">Gateway &amp; Program Distribution</h2>
                <span className="text-[11px] text-[#38BDF8] font-semibold">Live</span>
              </div>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={areaData}>
                    <defs>
                      <linearGradient id="tfAreaGlow" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#1D9FD8" stopOpacity={0.5} />
                        <stop offset="95%" stopColor="#1E2A78" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                    <XAxis dataKey="label" stroke="#64748b" fontSize={11} />
                    <YAxis stroke="#64748b" fontSize={11} />
                    <Tooltip contentStyle={{ backgroundColor: '#091229', borderColor: '#1D9FD8', borderRadius: 12 }} />
                    <Area type="monotone" dataKey="colleges" stroke="#38BDF8" strokeWidth={2.5} fill="url(#tfAreaGlow)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Segmented Comparison Bars (like reference AI-derived Comparison) */}
            <div className={cn(cardClass, 'md:col-span-5 flex flex-col justify-between gap-4')}>
              <div className="text-xs font-bold text-slate-300">Stage vs Off-Stage Mix</div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-3xl font-black text-white">{stageCount}</div>
                  <div className="text-[11px] text-slate-400 mb-2">Stage Items</div>
                  <div className="space-y-1.5">
                    {Array.from({ length: 6 }).map((_, i) => (
                      <div
                        key={i}
                        className={cn(
                          'h-2.5 rounded-sm',
                          i < 5 ? 'bg-gradient-to-r from-[#1D9FD8] to-emerald-400' : 'bg-white/10'
                        )}
                      />
                    ))}
                  </div>
                </div>
                <div>
                  <div className="text-3xl font-black text-white">{offStageCount}</div>
                  <div className="text-[11px] text-slate-400 mb-2">Off-Stage</div>
                  <div className="space-y-1.5">
                    {Array.from({ length: 6 }).map((_, i) => (
                      <div
                        key={i}
                        className={cn('h-2.5 rounded-sm', i < 3 ? 'bg-[#E85432]' : 'bg-white/10')}
                      />
                    ))}
                  </div>
                </div>
              </div>
              <div className="rounded-xl bg-white/[0.04] border border-white/10 p-2.5 text-[11px] text-slate-300">
                {publishedEvents} of {events.length} official events published.
              </div>
            </div>
          </div>
        </div>

        {/* Right 4 cols: Gateway Activity Heatmap */}
        <div className={cn(cardClass, 'lg:col-span-4 flex flex-col justify-between gap-4')}>
          <div>
            <h2 className="text-sm font-bold">Gateway Activity Heatmap</h2>
            <p className="text-[11px] text-slate-400 mt-0.5">Azhiyur · Athinhal · Alakkode</p>
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {Array.from({ length: 42 }).map((_, idx) => {
              const active = idx % 3 === 0 || idx % 5 === 0
              const hot = idx % 7 === 2 || idx % 11 === 1
              return (
                <motion.div
                  key={idx}
                  whileHover={{ scale: 1.15 }}
                  className={cn(
                    'h-6 rounded-md transition-colors',
                    hot ? 'bg-[#1D9FD8]' : active ? 'bg-[#1E2A78]' : 'bg-white/[0.06]'
                  )}
                />
              )
            })}
          </div>

          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/10 text-center">
            <div>
              <div className="text-base font-black text-[#38BDF8]">{gw1}</div>
              <div className="text-[10px] text-slate-400">Gateway 1</div>
            </div>
            <div>
              <div className="text-base font-black text-[#F5A623]">{gw2}</div>
              <div className="text-[10px] text-slate-400">Gateway 2</div>
            </div>
            <div>
              <div className="text-base font-black text-[#E85432]">{gw3}</div>
              <div className="text-[10px] text-slate-400">Gateway 3</div>
            </div>
          </div>
        </div>
      </div>

      {/* BENTO GRID ROW 3 */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        {/* Vibrant Gradient Insights Card */}
        <motion.div
          whileHover={{ y: -3 }}
          className="md:col-span-4 rounded-2xl p-6 bg-gradient-to-br from-[#1E2A78] via-[#1D9FD8] to-[#E85432] text-white shadow-2xl flex flex-col justify-between gap-5"
        >
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-[11px] font-bold w-fit">
            <Lightbulb className="w-3.5 h-3.5 text-[#F5A623]" /> 1G Insights
          </div>
          <p className="text-base sm:text-lg font-bold leading-snug">
            {colleges.length} CDIC colleges and {events.length} official programs loaded with zero-latency judging ready.
          </p>
          <div className="flex gap-1.5">
            {Array.from({ length: 10 }).map((_, i) => (
              <span key={i} className={cn('h-3 flex-1 rounded-sm', i < 6 ? 'bg-white' : 'bg-white/25')} />
            ))}
          </div>
        </motion.div>

        {/* Donut Chart Card */}
        <div className={cn(cardClass, 'md:col-span-4 flex items-center gap-4')}>
          <div className="w-32 h-32 shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={pieData} dataKey="value" innerRadius={36} outerRadius={54} paddingAngle={4}>
                  {pieData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-2 flex-1">
            <div className="text-xs font-bold text-slate-300">Program Categories</div>
            {pieData.map((d) => (
              <div key={d.name} className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 text-slate-300">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: d.color }} />
                  {d.name}
                </span>
                <span className="font-bold">{d.value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* 16-Segment Radial Arc Gauge (Quality / Readiness Score) */}
        <div className={cn(cardClass, 'md:col-span-4 flex flex-col items-center justify-between')}>
          <div className="w-full flex items-center justify-between">
            <span className="text-xs font-bold text-slate-300">Fest Readiness Score</span>
            <Link to="/admin/id-cards" className="text-[11px] font-bold text-[#38BDF8] hover:underline flex items-center gap-1">
              <Sparkles className="w-3 h-3" /> ID Studio
            </Link>
          </div>
          <div className="relative flex flex-col items-center py-2">
            <svg viewBox="0 0 200 110" className="w-48 h-28">
              {Array.from({ length: 16 }).map((_, idx) => {
                const angle = Math.PI + (idx / 15) * Math.PI
                const x1 = 100 + Math.cos(angle) * 62
                const y1 = 96 + Math.sin(angle) * 62
                const x2 = 100 + Math.cos(angle) * 86
                const y2 = 96 + Math.sin(angle) * 86
                return (
                  <line
                    key={idx}
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={idx < filledArc ? '#38BDF8' : 'rgba(255,255,255,0.12)'}
                    strokeWidth="7"
                    strokeLinecap="round"
                  />
                )
              })}
            </svg>
            <div className="-mt-10 text-center">
              <div className="text-3xl font-black text-white">{readinessPct}%</div>
              <div className="text-[11px] text-slate-400">System Readiness</div>
            </div>
          </div>
        </div>
      </div>
        </>
      )}

      {activeTab === 'reports' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            {
              title: 'College Standings & Points',
              desc: `${colleges.length} affiliated colleges with earned points, penalties & ranks.`,
              to: '/admin/reports',
              action: 'Open Reports Center →',
              accent: 'text-[#38BDF8]',
            },
            {
              title: 'Published Results & Audit',
              desc: `${publishedEvents} of ${events.length} official programs published.`,
              to: '/admin/results',
              action: 'Manage Results →',
              accent: 'text-[#F4A629]',
            },
            {
              title: 'Certificates & ID Studio',
              desc: 'Generate verified merit certificates, QR passes & official ID cards.',
              to: '/admin/certificates',
              action: 'Open Certificates →',
              accent: 'text-[#E85432]',
            },
          ].map((item) => (
            <div key={item.title} className={cn(cardClass, 'flex flex-col justify-between gap-4')}>
              <div className="space-y-2">
                <h3 className={cn('text-sm font-bold', item.accent)}>{item.title}</h3>
                <p className="text-xs text-slate-300 leading-relaxed">{item.desc}</p>
              </div>
              <Link
                to={item.to}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-white hover:text-[#38BDF8] transition"
              >
                <span>{item.action}</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'optimization' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className={cn(cardClass, 'space-y-3')}>
            <h3 className="text-sm font-bold text-[#38BDF8]">Schedule &amp; Venue Optimization</h3>
            <p className="text-xs text-slate-300">
              {conflicts.length === 0
                ? 'Zero stage or judge double-booking conflicts detected across all active slots.'
                : `${conflicts.length} conflict(s) require resolution in the Schedule Builder.`}
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <Link
                to="/admin/schedule-manager"
                className="rounded-xl bg-[#1D9FD8] text-white px-4 py-2 text-xs font-bold hover:brightness-110 transition"
              >
                Open Schedule Manager →
              </Link>
              <Link
                to="/admin/judges"
                className="rounded-xl border border-white/15 px-4 py-2 text-xs font-bold text-slate-200 hover:bg-white/10 transition"
              >
                Jury Assignments
              </Link>
            </div>
          </div>

          <div className={cn(cardClass, 'space-y-3')}>
            <h3 className="text-sm font-bold text-[#F4A629]">Registration &amp; Queue Health</h3>
            <p className="text-xs text-slate-300">
              {registrations.length} total entries ({pendingRegs} pending approval) across {participants.length} registered participants.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <Link
                to="/admin/registrations"
                className="rounded-xl bg-[#E85432] text-white px-4 py-2 text-xs font-bold hover:brightness-110 transition"
              >
                Review Pending Entries →
              </Link>
              <Link
                to="/admin/scanner"
                className="rounded-xl border border-white/15 px-4 py-2 text-xs font-bold text-slate-200 hover:bg-white/10 transition"
              >
                AI Sheet Scanner
              </Link>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'insights' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            { name: 'Gateway 1 · Azhiyur', colleges: gw1 },
            { name: 'Gateway 2 · Athinhal', colleges: gw2 },
            { name: 'Gateway 3 · Alakkode', colleges: gw3 },
          ].map((g) => (
            <div key={g.name} className={cn(cardClass, 'space-y-2')}>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#38BDF8]">
                {g.name}
              </span>
              <div className="text-3xl font-black text-white">{g.colleges} Colleges</div>
              <p className="text-xs text-slate-400">
                Stage items: <strong className="text-white">{stageCount}</strong> • Off-stage: <strong className="text-white">{offStageCount}</strong>
              </p>
            </div>
          ))}
          <div className={cn(cardClass, 'md:col-span-3 flex flex-wrap items-center justify-between gap-4')}>
            <div>
              <h3 className="text-sm font-bold text-white">Fest Intelligence &amp; Appeals</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {appeals.length} appeal(s) on record • System Readiness at {readinessPct}%
              </p>
            </div>
            <Link
              to="/admin/intelligence"
              className="rounded-xl bg-[#1D9FD8] text-white px-4 py-2 text-xs font-bold hover:brightness-110 transition"
            >
              Open Intelligence Hub →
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
  const passwordResetRequests = useFestStore((s) => s.passwordResetRequests)
  const approvePasswordReset = useFestStore((s) => s.approvePasswordReset)
  const dismissPasswordReset = useFestStore((s) => s.dismissPasswordReset)
  const pendingResets = passwordResetRequests.filter((r) => r.status === 'pending')
  const [showAdd, setShowAdd] = React.useState(false)
  const [editingCollegeId, setEditingCollegeId] = React.useState<string | null>(null)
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
          className="rounded-xl bg-[#38BDF8] text-[#090D1F] border-2 border-[#0D0D0D] px-4 py-2 text-xs font-mono font-bold uppercase cursor-pointer"
        >
          {showAdd ? 'Close Form' : '+ Add College'}
        </button>
      </div>

      {pendingResets.length > 0 && (
        <div
          className={cn(
            'rounded-2xl border-2 p-4 space-y-3',
            light ? 'bg-amber-50 border-amber-400' : 'bg-[#F5A623]/10 border-[#F5A623]/40'
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#F5A623]">
              Pending Password Reset Requests ({pendingResets.length})
            </h2>
            <span className="text-[11px] opacity-75">Submitted from Login → Forgot Password</span>
          </div>
          <div className="space-y-2">
            {pendingResets.map((req) => (
              <div
                key={req.id}
                className={cn(
                  'rounded-xl border p-3 flex flex-wrap items-center justify-between gap-3',
                  light ? 'bg-white border-amber-200' : 'bg-[#0B1430] border-white/10'
                )}
              >
                <div className="text-xs space-y-0.5">
                  <p className="font-bold">
                    <span className="font-mono text-[#38BDF8]">{req.username}</span> — {req.displayName}
                  </p>
                  <p className="opacity-75">
                    Phone: <span className="font-mono">{req.phone}</span> • Requested New Password:{' '}
                    <span className="font-mono text-[#F5A623]">{req.requestedPassword}</span>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => approvePasswordReset(req.id)}
                    className="rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-3 py-1.5 text-xs font-bold cursor-pointer"
                  >
                    Approve &amp; Set Password
                  </button>
                  <button
                    type="button"
                    onClick={() => dismissPasswordReset(req.id)}
                    className="rounded-lg bg-rose-500/15 text-rose-400 px-3 py-1.5 text-xs font-semibold cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {gateways.map((gw) => (
          <button
            key={gw}
            type="button"
            onClick={() => setSelectedGateway(gw)}
            className={cn(
              'px-4 py-2 rounded-full text-xs font-bold cursor-pointer transition',
              activeGateway === gw
                ? 'bg-[#38BDF8] text-[#090D1F]'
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
          onSubmit={(e) => {
            e.preventDefault()
            if (!name.trim()) return
            if (editingCollegeId) {
              updateCollege(editingCollegeId, {
                name: name.trim(),
                shortName: shortName.trim() || name.slice(0, 10),
                city: city.trim() || 'Kozhikode',
                district: district.trim() || 'Gateway 1 · Azhiyur',
                leaderName: leaderName.trim(),
                ...(username.trim() ? { username: username.trim().toUpperCase() } : {}),
              })
              // Passwords live in the database, not in the store.
              if (password.trim()) {
                void adminSetLeaderPassword(editingCollegeId, password.trim())
              } else if (username.trim()) {
                void adminSetCredential(editingCollegeId, username.trim().toUpperCase(), '')
              }
              setEditingCollegeId(null)
            } else {
              addCollege({
                name: name.trim(),
                shortName: shortName.trim() || name.slice(0, 10),
                city: city.trim() || 'Kozhikode',
                district: district.trim() || activeGateway || 'Gateway 1 · Azhiyur',
                principal: '',
                leaderName: leaderName.trim(),
              })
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
          className={cn('rounded-xl border-2 p-4 grid grid-cols-1 sm:grid-cols-4 gap-3', light ? 'bg-white border-[#0D0D0D]' : 'bg-[#0B1430] border-[#2E2E2B]')}
        >
          <input type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="College Full Name" className="sm:col-span-2 rounded-lg border border-current/20 bg-transparent px-3 py-2 text-xs" />
          <input type="text" value={shortName} onChange={(e) => setShortName(e.target.value)} placeholder="Short Name" className="rounded-lg border border-current/20 bg-transparent px-3 py-2 text-xs" />
          <input type="text" value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" className="rounded-lg border border-current/20 bg-transparent px-3 py-2 text-xs" />
          {editingCollegeId && (
            <>
              <input type="text" value={district} onChange={(e) => setDistrict(e.target.value)} placeholder="Gateway / District" className="rounded-lg border border-current/20 bg-transparent px-3 py-2 text-xs" />
              <input type="text" value={username} onChange={(e) => setUsername(e.target.value.toUpperCase())} placeholder="Username (DSAHFZ...)" className="rounded-lg border border-current/20 bg-transparent px-3 py-2 text-xs font-mono" />
              <input type="text" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" className="rounded-lg border border-current/20 bg-transparent px-3 py-2 text-xs font-mono" />
            </>
          )}
          <button type="submit" className="rounded-lg bg-[#2E4DFF] text-white px-4 py-2 text-xs font-bold cursor-pointer">
            {editingCollegeId ? 'Update College' : 'Save College'}
          </button>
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
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#38BDF8] text-[#090D1F] px-4 py-2 text-xs font-bold cursor-pointer"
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
                  ? 'bg-[#38BDF8] text-[#090D1F]'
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
              light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#0B1430] border-[#38BDF8]/18'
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
          <button type="submit" className="w-full rounded-xl bg-[#38BDF8] text-[#090D1F] py-2.5 text-xs font-bold cursor-pointer">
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
  const scores = useFestStore((s) => s.scores)
  const registrationOpen = useFestStore((s) => s.registrationOpen)
  const toggleRegistrationOpen = useFestStore((s) => s.toggleRegistrationOpen)
  const deleteRegistration = useFestStore((s) => s.deleteRegistration)
  const [pendingDeleteReg, setPendingDeleteReg] = useState<{ id: string; label: string } | null>(null)
  const updateRegistration = useFestStore((s) => s.updateRegistration)
  const showToast = useFestStore((s) => s.showToast)
  const [gatewayFilter, setGatewayFilter] = useState<string>('all')
  const [collegeFilter, setCollegeFilter] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState<string>('')
  const [viewMode, setViewMode] = useState<'by-college' | 'entries'>('by-college')
  const [statusFilter, setStatusFilter] = useState<'all' | 'registered' | 'pending'>('all')
  const [printOpen, setPrintOpen] = useState(false)
  const [printGateway, setPrintGateway] = useState<string>('all')
  const [printEventId, setPrintEventId] = useState<string>('all')
  const [printBusy, setPrintBusy] = useState(false)
  const softCard = cn('rounded-2xl border', light ? 'bg-white border-[#0D0D0D]/10' : 'bg-[#070D1F] border-white/[0.08]')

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
    setEditCodeLetter(reg.codeLetter)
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

  const gatewayFilteredColleges = useMemo(() => {
    return colleges.filter((c) => gatewayFilter === 'all' || collegeGateway(c) === gatewayFilter)
  }, [colleges, gatewayFilter])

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
          reg.codeLetter.toLowerCase().includes(q)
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
        const items = registrations.filter((reg) => reg.collegeId === college.id)
        const studentIds = new Set(items.flatMap((reg) => reg.participantIds))
        const lastSubmit = items.reduce((latest, reg) => {
          const time = new Date(reg.submittedAt).getTime()
          return Number.isNaN(time) ? latest : Math.max(latest, time)
        }, 0)
        return { college, items, studentCount: studentIds.size, lastSubmit }
      })
      .filter((row) => {
        if (statusFilter === 'registered' && row.items.length === 0) return false
        if (statusFilter === 'pending' && row.items.length > 0) return false
        if (!q) return true
        if (row.college.name.toLowerCase().includes(q) || row.college.code.toLowerCase().includes(q)) return true
        return row.items.some((reg) => {
          const ev = events.find((e) => e.id === reg.eventId)
          if (ev && (ev.title.toLowerCase().includes(q) || ev.code.toLowerCase().includes(q))) return true
          if (reg.codeLetter.toLowerCase().includes(q)) return true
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
  }, [colleges, registrations, events, participants, gatewayFilter, collegeFilter, statusFilter, searchQuery])

  const registeredCollegeIds = useMemo(
    () => new Set(registrations.map((reg) => reg.collegeId)),
    [registrations],
  )
  const registeredCount = colleges.filter((c) => registeredCollegeIds.has(c.id)).length
  const pendingCount = colleges.length - registeredCount
  const registeredPercent = colleges.length > 0 ? Math.round((registeredCount / colleges.length) * 100) : 0
  const gatewaySummary = GATEWAYS.map((gateway) => {
    const inGateway = colleges.filter((c) => collegeGateway(c) === gateway)
    const registered = inGateway.filter((c) => registeredCollegeIds.has(c.id)).length
    return { gateway, total: inGateway.length, registered, pending: inGateway.length - registered }
  })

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
      if (row.items.length === 0) {
        return [
          [
            row.college.code,
            row.college.name,
            gateway,
            'Not registered',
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
            'Registered',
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

  const exportCollegeWisePdf = () => {
    const scope =
      gatewayFilter === 'all' ? 'All gateways' : gatewayFilter
    const sections: PdfTableSection[] = GATEWAYS.filter(
      (gateway) => gatewayFilter === 'all' || gateway === gatewayFilter,
    ).map((gateway) => {
      const rows = collegeRows.filter((row) => collegeGateway(row.college) === gateway)
      return {
        heading: `${gatewayShort(gateway)} — ${rows.filter((r) => r.items.length > 0).length} of ${rows.length} registered`,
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
      subtitle: `${registeredCount} of ${colleges.length} colleges registered • ${pendingCount} pending`,
      meta: `${scope} • ${statusFilter === 'all' ? 'All colleges' : statusFilter === 'registered' ? 'Registered only' : 'Not registered only'} • ${collegeRows.length} colleges in view`,
      sections,
    })
    downloadBlob(blob, 'thanafus-registration-control.pdf')
    showToast('Registration control PDF downloaded')
  }

  // Section printed in the Session line. Events carry a category, not a
  // section, so the section is the event's own category.
  const sectionFor = (event: EventItem | undefined): string => {
    const labels: Record<string, string> = {
      music: 'Music Section',
      literature: 'Literature Section',
      theatre: 'Theatre Section',
      dance: 'Dance Section',
      visual_arts: 'Visual Arts Section',
      digital_arts: 'Digital Arts Section',
      cultural: 'Cultural Section',
      general: 'General Section',
    }
    return event ? labels[event.category] ?? 'General Section' : 'General Section'
  }

  const rankLabel = (position?: 1 | 2 | 3): string =>
    position === 1 ? '1st' : position === 2 ? '2nd' : position === 3 ? '3rd' : ''

  // One tabulation sheet and one stage slip per item, per gateway: ranks and
  // points are awarded inside a gateway, so a sheet never mixes gateways.
  const buildPrintSheets = (): PrintFormSheet[] => {
    const gateways = printGateway === 'all' ? [...GATEWAYS] : [printGateway]
    const scopeEvents = events.filter((ev) => printEventId === 'all' || ev.id === printEventId)
    const sheets: PrintFormSheet[] = []

    gateways.forEach((gateway) => {
      scopeEvents.forEach((event) => {
        const entries = registrations
          .filter((reg) => {
            if (reg.eventId !== event.id) return false
            if (reg.status === 'rejected') return false
            const college = colleges.find((c) => c.id === reg.collegeId)
            return college ? collegeGateway(college) === gateway : false
          })
          .slice()
          .sort((a, b) => a.codeLetter.localeCompare(b.codeLetter, undefined, { numeric: true }))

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
          const chestNumbers = reg.participantIds
            .map((pid) => participants.find((p) => p.id === pid)?.chestNumber ?? '')
            .filter(Boolean)
            .join(', ')
          return {
            serial: index + 1,
            codeLetter: reg.codeLetter,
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
            .filter(Boolean)
          if (people.length === 0) {
            return [{ codeLetter: reg.codeLetter, chest: '', name: '', college: college?.name ?? '' }]
          }
          return people.map((person) => ({
            codeLetter: reg.codeLetter,
            chest: person!.chestNumber,
            name: person!.fullName,
            college: college?.name ?? '',
          }))
        })

        sheets.push({
          gateway,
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
            Every college, what it entered and who is on each entry. Entries are approved automatically when a college registers.
          </p>
        </div>
        <button
          type="button"
          onClick={toggleRegistrationOpen}
          className={cn(
            'inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold cursor-pointer',
            registrationOpen ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
          )}
        >
          {registrationOpen ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
          {registrationOpen ? 'Registration Window: OPEN' : 'Registration Window: CLOSED'}
        </button>
      </div>

      {/* Gateway Pills + View Mode */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(['all', ...GATEWAYS] as string[]).map((gw) => {
            const scoped = colleges.filter((c) => gw === 'all' || collegeGateway(c) === gw)
            const registered = scoped.filter((c) => registeredCollegeIds.has(c.id)).length
            return (
              <button
                key={gw}
                type="button"
                onClick={() => {
                  setGatewayFilter(gw)
                  setCollegeFilter('all')
                }}
                className={cn(
                  'px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer transition',
                  gatewayFilter === gw
                    ? 'bg-[#F4A629] text-[#0D0D0D]'
                    : 'border border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
                )}
              >
                {gw === 'all' ? `All gateways (${registered}/${scoped.length})` : `${gatewayShort(gw)} (${registered}/${scoped.length})`}
              </button>
            )
          })}
        </div>

        <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 p-1">
          <button
            type="button"
            onClick={() => setViewMode('by-college')}
            className={cn(
              'px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition',
              viewMode === 'by-college' ? 'bg-[#F4A629] text-[#0D0D0D]' : 'text-slate-300 hover:text-white'
            )}
          >
            By College ({registeredCount})
          </button>
          <button
            type="button"
            onClick={() => setViewMode('entries')}
            className={cn(
              'px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition',
              viewMode === 'entries' ? 'bg-[#F4A629] text-[#0D0D0D]' : 'text-slate-300 hover:text-white'
            )}
          >
            All Entries ({filteredRegs.length})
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
              light ? 'bg-white border-[#0D0D0D]/15 text-[#0D0D0D]' : 'bg-[#070D1F] border-white/15 text-white'
            )}
          />
        </div>
        <CustomSelect
          value={collegeFilter}
          onChange={setCollegeFilter}
          ariaLabel="Filter by College"
          className="w-72"
          options={[
            { value: 'all', label: `All Colleges (${gatewayFilteredColleges.length})` },
            ...gatewayFilteredColleges.map((c) => ({
              value: c.id,
              label: `${c.code} — ${c.shortName}`,
            })),
          ]}
        />
      </div>

      {viewMode === 'by-college' ? (
        <div className="space-y-4">
          <div className={cn(softCard, 'space-y-3 p-4')}>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="flex items-end gap-5">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-[0.18em] opacity-60">Registered</p>
                  <p className="font-heading text-2xl font-extrabold text-[#F4A629]">
                    {registeredCount}
                    <span className="text-sm font-bold opacity-55"> / {colleges.length}</span>
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-black uppercase tracking-[0.18em] opacity-60">Pending</p>
                  <p className="font-heading text-2xl font-extrabold">{pendingCount}</p>
                </div>
              </div>
              <p className="text-[11px] opacity-60">
                {registeredPercent}% of colleges have entered at least one item
              </p>
            </div>

            <div className="h-2 overflow-hidden rounded-full bg-current/10">
              <div className="h-full rounded-full bg-[#F4A629]" style={{ width: `${registeredPercent}%` }} />
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {gatewaySummary.map((summary) => {
                const percent = summary.total > 0 ? Math.round((summary.registered / summary.total) * 100) : 0
                return (
                  <div
                    key={summary.gateway}
                    className={cn(
                      'rounded-xl border p-3',
                      light ? 'border-[#0D0D0D]/10 bg-white' : 'border-white/10 bg-white/[0.02]',
                    )}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="truncate text-[11px] font-bold">{gatewayShort(summary.gateway)}</p>
                      <p className="font-mono text-[11px] font-bold text-[#F4A629]">
                        {summary.registered}/{summary.total}
                      </p>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-current/10">
                      <div className="h-full rounded-full bg-[#F4A629]" style={{ width: `${percent}%` }} />
                    </div>
                    <p className="mt-1.5 text-[10px] opacity-55">{summary.pending} still pending</p>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {([
                { id: 'all' as const, label: `All colleges (${colleges.length})` },
                { id: 'registered' as const, label: `Registered (${registeredCount})` },
                { id: 'pending' as const, label: `Not registered (${pendingCount})` },
              ]).map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setStatusFilter(chip.id)}
                  className={cn(
                    'rounded-full px-3.5 py-1.5 text-xs font-bold transition cursor-pointer',
                    statusFilter === chip.id
                      ? 'bg-[#F4A629] text-[#0D0D0D] shadow'
                      : light
                        ? 'border border-[#0D0D0D]/12 text-[#0D0D0D]/70 hover:bg-[#0D0D0D]/5'
                        : 'border border-white/15 text-[#F5F2EA]/70 hover:bg-white/5',
                  )}
                >
                  {chip.label}
                </button>
              ))}
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={() => setPrintOpen(true)}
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
                const registered = row.items.length > 0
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
                          {registered ? (
                            <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-400">
                              <CheckCircle2 className="h-3 w-3" /> Registered
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-lg bg-[#E45231]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#FF6B4A]">
                              <Clock className="h-3 w-3" /> Not registered
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-sm font-bold leading-snug break-words">{row.college.name}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                        <span className="rounded-lg bg-current/10 px-1.5 py-0.5 font-semibold">
                          {row.items.length} {row.items.length === 1 ? 'entry' : 'entries'}
                        </span>
                        <span className="rounded-lg bg-current/10 px-1.5 py-0.5 font-semibold">
                          {row.studentCount} {row.studentCount === 1 ? 'student' : 'students'}
                        </span>
                        <span className="rounded-lg bg-current/10 px-1.5 py-0.5 font-semibold opacity-70">
                          {registered ? `Last ${formatSubmitTime(row.lastSubmit)}` : 'Nothing submitted'}
                        </span>
                      </div>
                    </div>

                    {registered ? (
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
                                    Code {reg.codeLetter}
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
                                    onClick={() => setPendingDeleteReg({ id: reg.id, label: `${ev?.code ?? 'Entry'} ${ev?.title ?? ''} · Code ${reg.codeLetter}` })}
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
                  light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#070D1F] border-white/[0.08]'
                )}
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-[#F4A629]">Code {reg.codeLetter}</span>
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
                    onClick={() => setPendingDeleteReg({ id: reg.id, label: `${ev?.code ?? 'Entry'} ${ev?.title ?? ''} · Code ${reg.codeLetter}` })}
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
        subtitle="A tabulation sheet and a stage slip for each item, A4 portrait, ruled for a pen."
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
            <p className="font-bold">Each item prints two pages:</p>
            <p>Tabulation sheet with S.NO, L.NO, chest number, the three judge marks, total, grade, rank and point, then the judges block with name, phone and sign, the date and the stage manager line.</p>
            <p>Stage slip with code number, chest number, name and college, and blank ABSENT/PRESENT and remarks columns, then the stage controller line.</p>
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
            ? `${colleges.find((c) => c.id === editingReg.collegeId)?.name ?? 'College'} • Code ${editingReg.codeLetter}`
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
                className="rounded-xl bg-[#38BDF8] text-[#090D1F] px-4 py-2 text-xs font-semibold cursor-pointer"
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
