import React, { useMemo, useRef, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import QRCode from 'qrcode'
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Pencil,
  Plus,
  QrCode,
  Search,
  Ticket,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react'
import { useFestStore } from '@/store/useFestStore'
import type {
  CommitteeCustomField,
  CommitteeMember,
  CommitteeMemberCategory,
} from '@/types'
import { CommitteeEditorialProfile } from '@/pages/public/CommitteeProfilePage'
import { Modal } from '@/components/ui/Modal'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { cn } from '@/utils/cn'
import { createZipBlob, dataUrlToBytes } from '@/utils/zip'

const CATEGORIES: CommitteeMemberCategory[] = [
  'Advisors',
  'Executive Committee',
  'Organizing Committee',
  'Convenors',
  'Media & Tech',
  'Stage & Programme',
  'Volunteers',
]

const ACCENT_OPTIONS = [
  { label: 'Default Blue (#2B388E)', value: '#2B388E' },
  { label: 'Crimson Red (#E11D48)', value: '#E11D48' },
  { label: 'Sky Cyan (#389AC4)', value: '#389AC4' },
  { label: 'Royal Lavender (#2B388E)', value: '#2B388E' },
  { label: 'Butter Gold (#F5A21F)', value: '#F5A21F' },
  { label: 'Mint Green (#2B388E)', value: '#2B388E' },
  { label: 'Coral Orange (#EF4E26)', value: '#EF4E26' },
]

function emptyDraft(): Omit<CommitteeMember, 'id' | 'createdAt' | 'slug'> {
  return {
    fullName: '',
    role: '',
    category: 'Advisors',
    displayOrder: 0,
    photoUrl: '',
    accentColor: '#2B388E',
    isPublic: true,
    socials: {
      instagram: { value: '', isPublic: true },
      linkedin: { value: '', isPublic: true },
      whatsapp: { value: '', isPublic: true },
      email: { value: '', isPublic: true },
      phone: { value: '', isPublic: true },
      facebook: { value: '', isPublic: true },
    },
    customFields: [],
  }
}

async function compressPortraitFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Failed to read file'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => resolve(String(reader.result || ''))
      img.onload = () => {
        const maxW = 720
        const maxH = 960
        let { width, height } = img
        if (width > maxW || height > maxH) {
          const ratio = Math.min(maxW / width, maxH / height)
          width = Math.round(width * ratio)
          height = Math.round(height * ratio)
        }
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve(String(reader.result || ''))
          return
        }
        ctx.drawImage(img, 0, 0, width, height)
        resolve(canvas.toDataURL('image/jpeg', 0.82))
      }
      img.src = String(reader.result || '')
    }
    reader.readAsDataURL(file)
  })
}

function initialsFromName(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0] ?? '')
    .join('')
    .toUpperCase() || 'CM'
}

export const AdminCommitteesPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const committeeMembers = useFestStore((s) => s.committeeMembers)
  const addCommitteeMember = useFestStore((s) => s.addCommitteeMember)
  const updateCommitteeMember = useFestStore((s) => s.updateCommitteeMember)
  const deleteCommitteeMember = useFestStore((s) => s.deleteCommitteeMember)
  const tickets = useFestStore((s) => s.tickets)
  const resolveTicket = useFestStore((s) => s.resolveTicket)
  const showToast = useFestStore((s) => s.showToast)

  const [query, setQuery] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draft, setDraft] = useState(emptyDraft())
  const [dragActive, setDragActive] = useState(false)
  const [downloadingZip, setDownloadingZip] = useState(false)
  const [showTickets, setShowTickets] = useState(false)

  // Live preview overlay
  const [previewMember, setPreviewMember] = useState<CommitteeMember | null>(null)

  // QR modal
  const [qrMember, setQrMember] = useState<CommitteeMember | null>(null)
  const [qrDataUrl, setQrDataUrl] = useState('')

  const fileInputRef = useRef<HTMLInputElement>(null)

  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  const profileUrl = (member: CommitteeMember) => `${origin}/committee/${member.slug}`

  const filteredMembers = useMemo(() => {
    const q = query.trim().toLowerCase()
    return [...committeeMembers]
      .filter((m) => {
        if (!q) return true
        return (
          m.fullName.toLowerCase().includes(q) ||
          m.role.toLowerCase().includes(q) ||
          m.slug.toLowerCase().includes(q) ||
          m.category.toLowerCase().includes(q)
        )
      })
      .sort((a, b) => a.displayOrder - b.displayOrder || a.fullName.localeCompare(b.fullName))
  }, [committeeMembers, query])

  const groupedMembers = useMemo(() => {
    const map = new Map<CommitteeMemberCategory, CommitteeMember[]>()
    filteredMembers.forEach((m) => {
      const list = map.get(m.category) || []
      list.push(m)
      map.set(m.category, list)
    })
    return CATEGORIES.filter((cat) => (map.get(cat)?.length ?? 0) > 0).map((cat) => ({
      category: cat,
      members: map.get(cat) || [],
    }))
  }, [filteredMembers])

  const openAddForm = () => {
    setEditingId(null)
    setDraft({
      ...emptyDraft(),
      displayOrder: committeeMembers.length + 1,
    })
    setFormOpen(true)
  }

  const openEditForm = (member: CommitteeMember) => {
    setEditingId(member.id)
    setDraft({
      fullName: member.fullName,
      role: member.role,
      category: member.category,
      displayOrder: member.displayOrder,
      photoUrl: member.photoUrl || '',
      accentColor: member.accentColor || '#2B388E',
      isPublic: member.isPublic,
      socials: {
        instagram: { ...member.socials.instagram },
        linkedin: { ...member.socials.linkedin },
        whatsapp: { ...member.socials.whatsapp },
        email: { ...member.socials.email },
        phone: { ...member.socials.phone },
        facebook: { ...member.socials.facebook },
      },
      customFields: (member.customFields || []).map((f) => ({ ...f })),
    })
    setFormOpen(true)
  }

  const handleCloseForm = () => {
    setFormOpen(false)
    setEditingId(null)
  }

  const handleFileSelected = async (file?: File) => {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      showToast('Please select an image file (JPG, PNG, or WebP)')
      return
    }
    try {
      const dataUrl = await compressPortraitFile(file)
      setDraft((prev) => ({ ...prev, photoUrl: dataUrl }))
      showToast('Portrait image attached')
    } catch {
      showToast('Could not read image file')
    }
  }

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    if (!draft.fullName.trim() || !draft.role.trim()) {
      showToast('Full Name and Role / Designation are required')
      return
    }
    if (editingId) {
      updateCommitteeMember(editingId, {
        ...draft,
        fullName: draft.fullName.trim().toUpperCase(),
        role: draft.role.trim().toUpperCase(),
      })
    } else {
      addCommitteeMember({
        ...draft,
        fullName: draft.fullName.trim().toUpperCase(),
        role: draft.role.trim().toUpperCase(),
      })
    }
    setFormOpen(false)
    setEditingId(null)
  }

  const handleDelete = (member: CommitteeMember) => {
    if (!window.confirm(`Delete "${member.fullName}" from the committee directory?`)) return
    deleteCommitteeMember(member.id)
  }

  const handleOpenQr = async (member: CommitteeMember) => {
    setQrMember(member)
    try {
      const url = await QRCode.toDataURL(profileUrl(member), {
        width: 512,
        margin: 2,
        color: { dark: '#0A0A0C', light: '#FFFFFF' },
      })
      setQrDataUrl(url)
    } catch {
      setQrDataUrl('')
      showToast('Could not generate QR code')
    }
  }

  const handleDownloadSingleQr = () => {
    if (!qrMember || !qrDataUrl) return
    const a = document.createElement('a')
    a.href = qrDataUrl
    a.download = `${qrMember.slug}-qr.png`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    showToast(`Downloaded QR for ${qrMember.fullName}`)
  }

  const handleDownloadAllZip = async () => {
    if (committeeMembers.length === 0) {
      showToast('Add at least one committee member first')
      return
    }
    setDownloadingZip(true)
    try {
      const entries = await Promise.all(
        committeeMembers.map(async (m) => {
          const dataUrl = await QRCode.toDataURL(profileUrl(m), {
            width: 512,
            margin: 2,
            color: { dark: '#0A0A0C', light: '#FFFFFF' },
          })
          return {
            name: `${String(m.displayOrder).padStart(2, '0')}-${m.slug}-qr.png`,
            data: dataUrlToBytes(dataUrl),
          }
        }),
      )
      const blob = createZipBlob(entries)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'thanafus-committee-qrcodes.zip'
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
      showToast(`Downloaded ${entries.length} QR codes as ZIP`)
    } catch {
      showToast('Failed to generate QR ZIP archive')
    } finally {
      setDownloadingZip(false)
    }
  }

  const updateSocial = (
    key: keyof CommitteeMember['socials'],
    patch: Partial<{ value: string; isPublic: boolean }>,
  ) => {
    setDraft((prev) => ({
      ...prev,
      socials: {
        ...prev.socials,
        [key]: { ...prev.socials[key], ...patch },
      },
    }))
  }

  const addCustomField = () => {
    const newField: CommitteeCustomField = {
      id: `cf-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      label: '',
      value: '',
      isPublic: true,
    }
    setDraft((prev) => ({ ...prev, customFields: [...prev.customFields, newField] }))
  }

  const updateCustomField = (id: string, patch: Partial<CommitteeCustomField>) => {
    setDraft((prev) => ({
      ...prev,
      customFields: prev.customFields.map((f) => (f.id === id ? { ...f, ...patch } : f)),
    }))
  }

  const removeCustomField = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      customFields: prev.customFields.filter((f) => f.id !== id),
    }))
  }

  const draftPreviewMember = (): CommitteeMember => ({
    ...draft,
    id: editingId || 'preview',
    slug: (draft.fullName || 'preview-member')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-'),
    fullName: (draft.fullName || 'MEMBER NAME').toUpperCase(),
    role: (draft.role || 'ROLE / DESIGNATION').toUpperCase(),
    createdAt: new Date().toISOString(),
  })

  const surface = light ? 'tf-card-light' : 'bg-[#16151A] border border-white/10 rounded-2xl'
  const inputClass = cn(
    'w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition',
    light
      ? 'bg-[#F2F4F9] border-[#DCDEE7] text-[#1D1B18] placeholder:text-[#6B6A73] focus:border-[#2B388E]'
      : 'bg-[#1D1C23] border-white/12 text-white placeholder:text-white/35 focus:border-[#389AC4]',
  )

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            to="/admin"
            className={cn(
              'w-8 h-8 rounded-full flex items-center justify-center transition',
              light ? 'hover:bg-black/10' : 'hover:bg-white/10',
            )}
            aria-label="Back to admin dashboard"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-[#2B388E]" />
            <h1 className="font-heading text-xl sm:text-2xl font-bold">Committee Manager</h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowTickets((v) => !v)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition cursor-pointer',
              showTickets
                ? 'bg-[#2B388E] text-[#14151C] border-transparent'
                : light
                  ? 'bg-[#F2F4F9] border-[#DCDEE7] text-[#1D1B18]'
                  : 'bg-white/[0.04] border-white/12 text-white/80 hover:bg-white/10',
            )}
          >
            <Ticket className="w-3.5 h-3.5" />
            Tickets ({tickets.filter((t) => t.status === 'open').length})
          </button>

          {formOpen ? (
            <button
              type="button"
              onClick={handleCloseForm}
              className="rounded-xl bg-[#F5A21F] hover:brightness-110 text-[#231F20] px-4 py-2 text-xs font-extrabold transition cursor-pointer"
            >
              Cancel
            </button>
          ) : (
            <button
              type="button"
              onClick={openAddForm}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#F5A21F] hover:brightness-110 text-[#231F20] px-4 py-2 text-xs font-extrabold transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Member
            </button>
          )}
        </div>
      </div>

      {/* Search + Download All QR Codes (ZIP) */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 opacity-45" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, role or profile slug..."
            className={cn(inputClass, 'pl-10 py-2.5')}
          />
        </div>
        <button
          type="button"
          onClick={() => void handleDownloadAllZip()}
          disabled={downloadingZip || committeeMembers.length === 0}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#2B388E] hover:bg-[#2B388E] text-white px-5 py-2.5 text-xs font-bold transition cursor-pointer disabled:opacity-50 shrink-0"
        >
          <Download className="w-4 h-4" />
          {downloadingZip ? 'Generating ZIP...' : 'Download All QR Codes (ZIP)'}
        </button>
      </div>

      {/* Support Tickets Collapsible Panel */}
      {showTickets && (
        <div className={cn(surface, 'p-5 space-y-3')}>
          <div className="flex items-center justify-between">
            <h2 className="font-heading font-bold text-sm flex items-center gap-2">
              <Ticket className="w-4 h-4 text-[#2B388E]" />
              Helpdesk &amp; Support Tickets
            </h2>
            <button
              type="button"
              onClick={() => setShowTickets(false)}
              className="text-xs opacity-60 hover:opacity-100 cursor-pointer"
            >
              Hide
            </button>
          </div>
          {tickets.length === 0 ? (
            <p className="text-xs opacity-60">No support tickets right now.</p>
          ) : (
            <div className="space-y-2.5">
              {tickets.map((t) => (
                <div
                  key={t.id}
                  className={cn(
                    'rounded-xl border p-3.5 flex flex-wrap items-center justify-between gap-3',
                    light ? 'border-[#DCDEE7] bg-[#F2F4F9]/60' : 'border-white/10 bg-white/[0.02]',
                  )}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <StatusBadge label={t.priority} variant={t.priority === 'high' ? 'danger' : 'gold'} />
                      <StatusBadge label={t.status} variant={t.status === 'resolved' ? 'green' : 'gold'} />
                    </div>
                    <p className="font-semibold text-sm mt-1">{t.subject}</p>
                    <p className="text-[11px] opacity-60">{t.fromName} • {t.createdAt}</p>
                  </div>
                  {t.status === 'open' && (
                    <button
                      type="button"
                      onClick={() => resolveTicket(t.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#2B388E] text-[#14151C] px-3 py-1.5 text-xs font-bold cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Mark Resolved
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Add / Edit Member Form */}
      {formOpen && (
        <form onSubmit={handleSave} className={cn(surface, 'p-5 sm:p-6 space-y-6')}>
          <div className="flex items-center gap-2 font-heading font-bold text-base">
            <Plus className="w-4 h-4 text-[#2B388E]" />
            {editingId ? 'Edit Committee Member' : 'Add New Committee Member'}
          </div>

          {/* Top 2-column row: details + portrait uploader */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1.5">Full Name *</label>
                <input
                  type="text"
                  required
                  value={draft.fullName}
                  onChange={(e) => setDraft((p) => ({ ...p, fullName: e.target.value }))}
                  placeholder="NAME"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1.5">Role / Designation *</label>
                <input
                  type="text"
                  required
                  value={draft.role}
                  onChange={(e) => setDraft((p) => ({ ...p, role: e.target.value }))}
                  placeholder="e.g. CHIEF ADVISOR, MEDIA LEAD"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1.5">Committee Category *</label>
                <select
                  value={draft.category}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, category: e.target.value as CommitteeMemberCategory }))
                  }
                  className={inputClass}
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat} className="text-[#231F20]">
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1.5">Display Order</label>
                <input
                  type="number"
                  min={0}
                  value={draft.displayOrder}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, displayOrder: Math.max(0, Number(e.target.value)) }))
                  }
                  className={inputClass}
                />
              </div>
            </div>

            <div className="lg:col-span-6 flex flex-col">
              <label className="block text-xs font-semibold mb-1.5">
                Portrait Photograph (Editorial Portrait)
              </label>
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault()
                  setDragActive(true)
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault()
                  setDragActive(false)
                  void handleFileSelected(e.dataTransfer.files?.[0])
                }}
                className={cn(
                  'flex-1 min-h-[240px] rounded-2xl border-2 border-dashed flex flex-col items-center justify-center p-4 cursor-pointer transition relative overflow-hidden',
                  dragActive
                    ? 'border-[#389AC4] bg-[#389AC4]/10'
                    : light
                      ? 'border-[#D2D5E0] bg-[#F2F4F9]/60 hover:border-[#2B388E]'
                      : 'border-white/15 bg-[#1C1B22] hover:border-white/35',
                )}
              >
                {draft.photoUrl ? (
                  <div className="w-full h-full flex flex-col items-center gap-3">
                    <img
                      src={draft.photoUrl}
                      alt="Portrait preview"
                      className="h-52 w-auto rounded-xl object-cover border border-white/15"
                    />
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] opacity-65">Click to replace photo</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          setDraft((p) => ({ ...p, photoUrl: '' }))
                        }}
                        className="text-[11px] font-semibold text-[#C13C1B] hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="text-center space-y-2">
                    <Upload className="w-7 h-7 mx-auto opacity-50" />
                    <p className="text-xs font-semibold">Click or drag to upload portrait photo</p>
                    <p className="text-[11px] opacity-45">High resolution portrait composition recommended</p>
                  </div>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => void handleFileSelected(e.target.files?.[0])}
                />
              </div>
            </div>
          </div>

          {/* Social & Contact Rows */}
          <div className={cn('rounded-2xl border p-4 sm:p-5 space-y-4', light ? 'border-[#DCDEE7] bg-[#F2F4F9]/40' : 'border-white/10 bg-black/20')}>
            <div>
              <h3 className="text-sm font-bold">Social &amp; Contact Rows</h3>
              <p className="text-[11px] opacity-55 mt-0.5">
                Each row generates a full-width clickable row on the editorial profile with ↗ arrow.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {(
                [
                  { key: 'instagram', label: 'INSTAGRAM', placeholder: 'username or instagram.com/...' },
                  { key: 'linkedin', label: 'LINKEDIN', placeholder: 'username or linkedin.com/in/...' },
                  { key: 'whatsapp', label: 'WHATSAPP', placeholder: '+91 9876543210' },
                  { key: 'email', label: 'EMAIL', placeholder: 'name@example.com' },
                  { key: 'phone', label: 'PHONE', placeholder: '+91 9876543210' },
                  { key: 'facebook', label: 'FACEBOOK', placeholder: 'username or facebook.com/...' },
                ] as const
              ).map((item) => (
                <div
                  key={item.key}
                  className={cn(
                    'rounded-xl border p-3.5 space-y-2.5',
                    light ? 'border-[#DCDEE7] bg-[#FFFFFF]' : 'border-white/10 bg-[#1C1B22]',
                  )}
                >
                  <label className="block text-[11px] font-bold tracking-wider opacity-75">
                    {item.label}
                  </label>
                  <input
                    type="text"
                    value={draft.socials[item.key].value}
                    onChange={(e) => updateSocial(item.key, { value: e.target.value })}
                    placeholder={item.placeholder}
                    className={cn(inputClass, 'py-2 text-xs')}
                  />
                  <label className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider opacity-75 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={draft.socials[item.key].isPublic}
                      onChange={(e) => updateSocial(item.key, { isPublic: e.target.checked })}
                      className="rounded accent-[#2B388E] w-3.5 h-3.5"
                    />
                    PUBLIC [ON/OFF]
                  </label>
                </div>
              ))}
            </div>
          </div>

          {/* Custom Editorial Information Fields */}
          <div className={cn('rounded-2xl border p-4 sm:p-5 space-y-3', light ? 'border-[#DCDEE7] bg-[#F2F4F9]/40' : 'border-white/10 bg-black/20')}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold">Custom Editorial Information Fields</h3>
                <p className="text-[11px] opacity-55 mt-0.5">
                  Add custom fields like Department, Batch, College, Organization, etc.
                </p>
              </div>
              <button
                type="button"
                onClick={addCustomField}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider cursor-pointer transition',
                  light ? 'border-[#DCDEE7] bg-[#FFFFFF] hover:bg-[#E4E7EF]' : 'border-white/15 bg-white/5 hover:bg-white/10',
                )}
              >
                <Plus className="w-3.5 h-3.5" /> Add Field
              </button>
            </div>

            {draft.customFields.length === 0 ? (
              <p className="text-xs italic opacity-45">
                No custom fields configured yet (e.g. Department, Batch, College).
              </p>
            ) : (
              <div className="space-y-2.5">
                {draft.customFields.map((field) => (
                  <div
                    key={field.id}
                    className={cn(
                      'rounded-xl border p-3 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center',
                      light ? 'border-[#DCDEE7] bg-[#FFFFFF]' : 'border-white/10 bg-[#1C1B22]',
                    )}
                  >
                    <input
                      type="text"
                      value={field.label}
                      onChange={(e) => updateCustomField(field.id, { label: e.target.value })}
                      placeholder="Label (e.g. College)"
                      className={cn(inputClass, 'sm:col-span-4 py-2 text-xs')}
                    />
                    <input
                      type="text"
                      value={field.value}
                      onChange={(e) => updateCustomField(field.id, { value: e.target.value })}
                      placeholder="Value"
                      className={cn(inputClass, 'sm:col-span-5 py-2 text-xs')}
                    />
                    <label className="sm:col-span-2 inline-flex items-center gap-1.5 text-[10px] font-bold uppercase cursor-pointer">
                      <input
                        type="checkbox"
                        checked={field.isPublic}
                        onChange={(e) => updateCustomField(field.id, { isPublic: e.target.checked })}
                        className="accent-[#2B388E]"
                      />
                      Public
                    </label>
                    <button
                      type="button"
                      onClick={() => removeCustomField(field.id)}
                      className="sm:col-span-1 justify-self-end text-[#C13C1B] hover:bg-[#EF4E26]/10 rounded-lg p-1.5 cursor-pointer"
                      aria-label="Remove custom field"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Public Profile / Accent Color / Live Preview Bar */}
          <div className={cn('rounded-2xl border p-4 sm:p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-center', light ? 'border-[#DCDEE7] bg-[#F2F4F9]/40' : 'border-white/10 bg-black/20')}>
            <div className="md:col-span-4">
              <label className="inline-flex items-start gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={draft.isPublic}
                  onChange={(e) => setDraft((p) => ({ ...p, isPublic: e.target.checked }))}
                  className="mt-0.5 rounded accent-[#2B388E] w-4 h-4"
                />
                <span>
                  <span className="block text-xs font-bold uppercase tracking-wider">
                    Public Profile [ON/OFF]
                  </span>
                  <span className="block text-[10px] opacity-55 mt-0.5">
                    When OFF, shows &quot;PROFILE CURRENTLY UNAVAILABLE&quot;
                  </span>
                </span>
              </label>
            </div>

            <div className="md:col-span-4">
              <label className="block text-[10px] font-bold uppercase tracking-wider opacity-60 mb-1.5">
                Profile Accent Color
              </label>
              <select
                value={draft.accentColor}
                onChange={(e) => setDraft((p) => ({ ...p, accentColor: e.target.value }))}
                className={cn(inputClass, 'py-2 text-xs')}
              >
                {ACCENT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value} className="text-[#231F20]">
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-4">
              <label className="block text-[10px] font-bold uppercase tracking-wider opacity-60 mb-1.5">
                Live Editorial Preview
              </label>
              <button
                type="button"
                onClick={() => setPreviewMember(draftPreviewMember())}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#2B388E]/60 bg-[#2B388E]/10 hover:bg-[#2B388E]/20 text-[#2B388E] py-2.5 px-4 text-xs font-bold transition cursor-pointer"
              >
                <Eye className="w-4 h-4" />
                Preview Profile
              </button>
            </div>
          </div>

          {/* Submit Footer */}
          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={handleCloseForm}
              className={cn(
                'rounded-xl px-5 py-2.5 text-xs font-bold transition cursor-pointer',
                light ? 'bg-[#DCDEE7] text-[#1D1B18] hover:bg-[#D2D5E0]' : 'bg-white/10 text-white hover:bg-white/15',
              )}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#F5A21F] hover:brightness-110 text-[#231F20] px-5 py-2.5 text-xs font-extrabold transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {editingId ? 'Save Changes' : 'Add Member'}
            </button>
          </div>
        </form>
      )}

      {/* Member Cards Grid (grouped by category) */}
      {groupedMembers.length === 0 ? (
        <div className={cn(surface, 'p-12 text-center space-y-3')}>
          <div className="w-14 h-14 rounded-2xl bg-[#F5A21F]/15 text-[#2B388E] flex items-center justify-center mx-auto">
            <Users className="w-7 h-7" />
          </div>
          <h3 className="font-heading text-lg font-bold">
            {committeeMembers.length === 0 ? 'No Committee Members Yet' : 'No Matching Members'}
          </h3>
          <p className="text-xs opacity-60 max-w-md mx-auto">
            {committeeMembers.length === 0
              ? 'Click "+ Add Member" to create editorial committee profiles with scannable QR codes, social rows, and live preview.'
              : 'Try a different search keyword.'}
          </p>
          {committeeMembers.length === 0 && !formOpen && (
            <button
              type="button"
              onClick={openAddForm}
              className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-[#F5A21F] text-[#231F20] px-5 py-2.5 text-xs font-extrabold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add First Member
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-7">
          {groupedMembers.map((group) => (
            <section key={group.category} className="space-y-3">
              <div className="flex items-center justify-between border-b border-current/10 pb-2">
                <h2 className="font-heading text-base font-bold">{group.category}</h2>
                <span className="text-xs opacity-55">
                  {group.members.length} {group.members.length === 1 ? 'member' : 'members'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {group.members.map((member) => {
                  const accent = member.accentColor || '#2B388E'
                  return (
                    <div
                      key={member.id}
                      className={cn(
                        'rounded-2xl overflow-hidden border flex flex-col group transition-transform duration-200 hover:-translate-y-0.5',
                        light ? 'bg-[#FFFFFF] border-[#DCDEE7] shadow-sm' : 'bg-[#16151A] border-white/10',
                      )}
                    >
                      {/* Portrait Image with Center Hover Edit / Delete */}
                      <div
                        className="relative aspect-[3/4] w-full overflow-hidden bg-[#161B2A]"
                        style={{ borderBottom: `3px solid ${accent}` }}
                      >
                        {member.photoUrl ? (
                          <img
                            src={member.photoUrl}
                            alt={member.fullName}
                            className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#1E2436] to-[#0D101B]">
                            <span className="font-display text-6xl font-black opacity-85" style={{ color: accent }}>
                              {initialsFromName(member.fullName)}
                            </span>
                            <span className="text-[10px] uppercase tracking-[0.25em] text-white/40 mt-3">
                              No Photo
                            </span>
                          </div>
                        )}

                        {/* Hover Edit / Delete Overlay */}
                        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity flex items-center justify-center gap-3">
                          <button
                            type="button"
                            onClick={() => openEditForm(member)}
                            className="w-10 h-10 rounded-full bg-[#2B388E] hover:bg-[#2B388E] text-white flex items-center justify-center shadow-lg transition hover:scale-110 cursor-pointer"
                            aria-label={`Edit ${member.fullName}`}
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(member)}
                            className="w-10 h-10 rounded-full bg-[#EF4E26] hover:bg-[#EF4E26] text-white flex items-center justify-center shadow-lg transition hover:scale-110 cursor-pointer"
                            aria-label={`Delete ${member.fullName}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Card Details */}
                      <div className="p-3.5 space-y-2.5 flex-1 flex flex-col justify-between">
                        <div>
                          <h3 className="font-heading font-extrabold text-sm uppercase tracking-tight line-clamp-1">
                            {member.fullName}
                          </h3>
                          <p
                            className="text-[11px] font-bold uppercase tracking-wider line-clamp-1 mt-0.5"
                            style={{ color: accent }}
                          >
                            {member.role}
                          </p>
                          <div className="flex items-center justify-between text-[10px] mt-2">
                            <span className={cn('font-bold uppercase tracking-wider', member.isPublic ? 'text-[#2B388E]' : 'text-[#B26A0B]')}>
                              {member.isPublic ? 'PUBLIC' : 'PRIVATE'}
                            </span>
                            <span className="opacity-55">Order: {member.displayOrder}</span>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => void handleOpenQr(member)}
                            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-white hover:bg-[#F2F4F9] text-[#0A0A0C] py-2 text-[11px] font-extrabold uppercase tracking-wide transition cursor-pointer"
                          >
                            <QrCode className="w-3.5 h-3.5" />
                            QR Code
                          </button>
                          <button
                            type="button"
                            onClick={() => setPreviewMember(member)}
                            className={cn(
                              'inline-flex items-center justify-center gap-1.5 rounded-lg border py-2 text-[11px] font-bold uppercase tracking-wide transition cursor-pointer',
                              light
                                ? 'bg-[#1D1B18] border-[#1D1B18] text-white hover:bg-[#2f2c27]'
                                : 'bg-white/[0.06] border-white/15 text-white hover:bg-white/12',
                            )}
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Preview
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* QR Code Modal */}
      <Modal
        open={Boolean(qrMember)}
        onClose={() => setQrMember(null)}
        title={qrMember ? `${qrMember.fullName} — QR Code` : ''}
        subtitle={qrMember ? `${qrMember.role} • ${qrMember.category}` : undefined}
        light={light}
        maxWidth="max-w-md"
      >
        {qrMember && (
          <div className="space-y-4 text-center">
            <div className="bg-white rounded-2xl p-5 inline-flex items-center justify-center mx-auto shadow-md">
              {qrDataUrl ? (
                <img src={qrDataUrl} alt={`QR code for ${qrMember.fullName}`} className="w-56 h-56" />
              ) : (
                <div className="w-56 h-56 flex items-center justify-center text-[#231F20]/50 text-xs">
                  Generating QR...
                </div>
              )}
            </div>

            <div className={cn('rounded-xl border px-3 py-2 text-xs break-all', light ? 'bg-[#F2F4F9] border-[#DCDEE7]' : 'bg-white/5 border-white/10')}>
              {profileUrl(qrMember)}
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={handleDownloadSingleQr}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#2B388E] hover:bg-[#2B388E] text-white py-2.5 text-xs font-bold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                PNG
              </button>
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(profileUrl(qrMember))
                  showToast('Profile URL copied')
                }}
                className={cn(
                  'inline-flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-bold cursor-pointer',
                  light ? 'border-[#DCDEE7] bg-[#F2F4F9]' : 'border-white/15 bg-white/5 hover:bg-white/10',
                )}
              >
                <Copy className="w-3.5 h-3.5" />
                Copy
              </button>
              <Link
                to={`/committee/${qrMember.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#F5A21F] hover:brightness-110 text-[#231F20] py-2.5 text-xs font-extrabold"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open
              </Link>
            </div>
          </div>
        )}
      </Modal>

      {/* Fullscreen Editorial Profile Preview Overlay */}
      {previewMember && (
        <div className="fixed inset-0 z-[100] overflow-y-auto bg-[#0A0A0C]">
          <CommitteeEditorialProfile
            member={previewMember}
            isPreview
            onClose={() => setPreviewMember(null)}
          />
          <button
            type="button"
            onClick={() => setPreviewMember(null)}
            className="fixed bottom-5 right-5 z-[110] inline-flex items-center gap-1.5 rounded-full bg-white text-[#0A0A0C] px-4 py-2.5 text-xs font-extrabold shadow-2xl cursor-pointer md:hidden"
          >
            <X className="w-4 h-4" />
            Close Preview
          </button>
        </div>
      )}
    </div>
  )
}
