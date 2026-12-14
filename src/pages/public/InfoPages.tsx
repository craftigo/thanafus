import React, { useState } from 'react'
import { Download, Mail, MapPin, Phone, Search, ShieldCheck, Users } from 'lucide-react'
import { DEMO_FAQS, DEMO_RESOURCES } from '@/data/mock/operations'
import { useFestStore } from '@/store/useFestStore'
import { downloadCsvFile } from '@/utils/export'
import { StatusBadge } from '@/components/ui/StatusBadge'

const PageShell: React.FC<{ eyebrow: string; title: string; subtitle?: string; children: React.ReactNode }> = ({
  eyebrow,
  title,
  subtitle,
  children,
}) => (
  <section className="mx-auto max-w-[1440px] px-4 sm:px-8 py-14 sm:py-20 space-y-10">
    <div className="max-w-3xl space-y-3">
      <p className="text-xs uppercase tracking-[0.25em] text-[#D9FF3F]">{eyebrow}</p>
      <h1 className="font-heading text-3xl sm:text-5xl font-bold">{title}</h1>
      {subtitle && <p className="text-sm sm:text-base text-[#8E8E86] leading-relaxed">{subtitle}</p>}
    </div>
    {children}
  </section>
)

export const AboutPage: React.FC = () => (
  <PageShell
    eyebrow="About THANAFUS"
    title="A Cultural Ecosystem for Fifty Affiliated Campuses"
    subtitle="THANAFUS is designed as a unified inter-college art festival platform uniting literary, musical, theatrical, classical, and digital competitions under one transparent digital roof."
  >
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {[
        { title: 'Impartial Adjudication', desc: 'Anonymous code-letter judging ensures every performance is evaluated purely on craft, expression, and mastery.' },
        { title: '50-College Scale', desc: 'Built to coordinate contingent registrations, bonafide checks, stage slots, and real-time scoring across 50 colleges.' },
        { title: 'Editorial Storytelling', desc: 'Public showcases celebrate student artists with gallery archives, live stage boards, and verified certificates.' },
      ].map((card) => (
        <div key={card.title} className="rounded-2xl border border-[#D9FF3F]/20 bg-[#161616] p-6 space-y-2">
          <h3 className="font-heading text-xl font-semibold text-[#D9FF3F]">{card.title}</h3>
          <p className="text-sm text-[#8E8E86] leading-relaxed">{card.desc}</p>
        </div>
      ))}
    </div>
  </PageShell>
)

export const ThemePage: React.FC = () => (
  <PageShell
    eyebrow="Temporary Theme Showcase"
    title="Kinetic Festival Poster (Neo-Brutalist Phase 01)"
    subtitle="This bold poster palette and Swiss-grid typography system is a Phase 01 demonstration identity. The final visual identity will be confirmed by the project owner in Phase 02."
  >
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
      {[
        { name: 'Ink Black Canvas', hex: '#0D0D0D' },
        { name: 'Acid Chartreuse', hex: '#D9FF3F' },
        { name: 'Vermilion Live', hex: '#FF4D2E' },
        { name: 'Poster Cream', hex: '#F5F2EA' },
        { name: 'Electric Cobalt', hex: '#2E4DFF' },
        { name: 'Elevated Charcoal', hex: '#161616' },
        { name: 'Muted Slate', hex: '#8E8E86' },
        { name: 'Crisp White', hex: '#FFFFFF' },
      ].map((swatch) => (
        <div key={swatch.hex} className="rounded-xl border-2 border-[#2E2E2B] overflow-hidden bg-[#161616]">
          <div className="h-24 border-b-2 border-[#2E2E2B]" style={{ backgroundColor: swatch.hex }} />
          <div className="p-4">
            <p className="text-sm font-bold">{swatch.name}</p>
            <p className="text-xs text-[#D9FF3F] font-mono">{swatch.hex}</p>
          </div>
        </div>
      ))}
    </div>
  </PageShell>
)

export const RulesPage: React.FC = () => (
  <PageShell
    eyebrow="Festival Bylaws (Demo)"
    title="General Rules & Eligibility Guidelines"
    subtitle="Sample governance rules demonstrating how future server-side registration, judging, and penalty rules will operate."
  >
    <div className="space-y-4">
      {[
        'Each affiliated college may register up to the configured per-event entry cap (typically 1 group or 2 individual entries).',
        'Valid college ID and principal-signed bonafide authorization are required prior to chest number issuance.',
        'Stage events enforce strict time bells; exceeding maximum duration may incur jury or controller point deductions.',
        'Anonymous judging hides participant and college identities behind randomized code letters (A01, B02, etc.).',
        'Appeals must be filed by the College Leader within 2 hours of result publication with supporting documentation.',
      ].map((rule, i) => (
        <div key={i} className="rounded-2xl border border-[#D9FF3F]/15 bg-[#161616] p-5 flex gap-4 items-start">
          <span className="font-display font-bold text-[#D9FF3F]">0{i + 1}</span>
          <p className="text-sm text-[#F5F2EA]/90 leading-relaxed">{rule}</p>
        </div>
      ))}
    </div>
  </PageShell>
)

export const CommitteePage: React.FC = () => {
  const committees = useFestStore((s) => s.committees)
  return (
    <PageShell
      eyebrow="Organizing Structure"
      title="Festival Committees"
      subtitle="Eight specialized operational committees coordinating stages, hospitality, media, and certification."
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {committees.map((c) => (
          <div key={c.id} className="rounded-2xl border border-[#D9FF3F]/20 bg-[#161616] p-6 space-y-3">
            <div className="flex items-center justify-between">
              <Users className="w-5 h-5 text-[#D9FF3F]" />
              <StatusBadge label={`${c.memberCount} Volunteers`} variant="gold" />
            </div>
            <h3 className="font-heading text-xl font-bold">{c.name} Committee</h3>
            <p className="text-xs text-[#8E8E86] leading-relaxed">{c.description}</p>
            <div className="pt-3 border-t border-[#D9FF3F]/15 text-xs space-y-1">
              <p><span className="text-[#8E8E86]">Lead:</span> {c.leadName}</p>
              <p><span className="text-[#8E8E86]">Shift:</span> {c.shift}</p>
            </div>
          </div>
        ))}
      </div>
    </PageShell>
  )
}

export const DownloadsPage: React.FC = () => {
  const showToast = useFestStore((s) => s.showToast)
  const handleCsvTemplate = () => {
    downloadCsvFile(
      'thanafus-participant-template.csv',
      ['Full Name', 'Gender', 'DOB', 'Phone', 'Email', 'Course', 'Academic Year', 'Age Category'],
      [['Sample Artist', 'Female', '2004-05-14', '+91 98000 00001', 'artist@demo.thanafus.edu', 'B.A. Literature', '2nd Year', 'senior']]
    )
    showToast('Downloaded real CSV sample template')
  }

  return (
    <PageShell
      eyebrow="Resources & Templates"
      title="Downloads Center"
      subtitle="CSV templates generate real local files; PDF previews are clearly labeled as Phase 01 simulated downloads."
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {DEMO_RESOURCES.map((res) => {
          const isCsv = res.format.includes('CSV')
          return (
            <div key={res.id} className="rounded-2xl border border-[#D9FF3F]/20 bg-[#161616] p-6 flex items-center justify-between gap-4">
              <div>
                <StatusBadge label={res.format} variant={isCsv ? 'green' : 'muted'} />
                <h3 className="mt-2 font-heading text-lg font-semibold">{res.title}</h3>
                <p className="text-xs text-[#8E8E86] mt-1">{res.category} • {res.size} • Updated {res.updated}</p>
              </div>
              <button
                type="button"
                onClick={() => (isCsv ? handleCsvTemplate() : showToast(`Simulated PDF preview for "${res.title}"`))}
                className="rounded-xl bg-[#D9FF3F] text-[#0D0D0D] px-4 py-2.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Download className="w-4 h-4" />
                {isCsv ? 'Download CSV' : 'Preview (Demo)'}
              </button>
            </div>
          )
        })}
      </div>
    </PageShell>
  )
}

export const ContactPage: React.FC = () => {
  const showToast = useFestStore((s) => s.showToast)
  const [name, setName] = useState('')
  const [message, setMessage] = useState('')

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !message.trim()) return
    showToast('Demo inquiry recorded locally (no email sent in Phase 01)')
    setName('')
    setMessage('')
  }

  return (
    <PageShell
      eyebrow="Festival Secretariat (Demo)"
      title="Contact & Helpdesk"
      subtitle="Fictional contact details for Phase 01 demonstration. Inquiries remain local."
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 space-y-4">
          {[
            { icon: MapPin, label: 'Festival Secretariat', val: 'Cultural Pavilion, University Campus (Demo)' },
            { icon: Mail, label: 'Demo Email', val: 'secretariat@demo.thanafus.edu' },
            { icon: Phone, label: 'Demo Helpline', val: '+91 98000 12345 (Fictional)' },
          ].map((item) => (
            <div key={item.label} className="rounded-2xl border border-[#D9FF3F]/20 bg-[#161616] p-5 flex items-center gap-4">
              <item.icon className="w-5 h-5 text-[#D9FF3F] shrink-0" />
              <div>
                <p className="text-xs text-[#8E8E86]">{item.label}</p>
                <p className="text-sm font-medium">{item.val}</p>
              </div>
            </div>
          ))}
        </div>
        <form onSubmit={handleSubmit} className="lg:col-span-7 rounded-2xl border border-[#D9FF3F]/20 bg-[#161616] p-6 space-y-4">
          <h3 className="font-heading text-xl font-semibold">Send a Demo Message</h3>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your Name / College"
            className="w-full rounded-xl border border-[#D9FF3F]/20 bg-[#0D0D0D] px-4 py-2.5 text-sm outline-none focus:border-[#D9FF3F]"
          />
          <textarea
            required
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Inquiry or feedback..."
            className="w-full rounded-xl border border-[#D9FF3F]/20 bg-[#0D0D0D] px-4 py-2.5 text-sm outline-none focus:border-[#D9FF3F]"
          />
          <button type="submit" className="rounded-full bg-[#D9FF3F] text-[#0D0D0D] px-6 py-2.5 text-sm font-semibold cursor-pointer">
            Submit Demo Inquiry
          </button>
        </form>
      </div>
    </PageShell>
  )
}

export const FaqPage: React.FC = () => {
  const [query, setQuery] = useState('')
  const filtered = DEMO_FAQS.filter(
    (f) => f.q.toLowerCase().includes(query.toLowerCase()) || f.a.toLowerCase().includes(query.toLowerCase())
  )
  return (
    <PageShell eyebrow="Frequently Asked Questions" title="Demo Guide & FAQ">
      <div className="relative max-w-md">
        <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8E8E86]" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter questions..."
          className="w-full rounded-full border border-[#D9FF3F]/25 bg-[#161616] pl-10 pr-4 py-2.5 text-sm outline-none focus:border-[#D9FF3F]"
        />
      </div>
      <div className="space-y-4">
        {filtered.map((item) => (
          <div key={item.q} className="rounded-2xl border border-[#D9FF3F]/20 bg-[#161616] p-6 space-y-2">
            <h3 className="font-heading text-lg font-semibold text-[#D9FF3F] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0" /> {item.q}
            </h3>
            <p className="text-sm text-[#8E8E86] leading-relaxed">{item.a}</p>
          </div>
        ))}
      </div>
    </PageShell>
  )
}
