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
      <p className="text-xs uppercase tracking-[0.25em] text-[#38BDF8]">{eyebrow}</p>
      <h1 className="font-heading text-3xl sm:text-5xl font-bold">{title}</h1>
      {subtitle && <p className="text-sm sm:text-base text-[#8E8E86] leading-relaxed">{subtitle}</p>}
    </div>
    {children}
  </section>
)

export const AboutPage: React.FC = () => (
  <PageShell
    eyebrow="About THANAFUS 7.0"
    title="Co-ordination of Darussalam Islamic Colleges (CDIC)"
    subtitle="THANAFUS 7.0 (2026–27) is the biennial inter-collegiate fest of Jamia Darussalam Al Islamiyya, Nandi — uniting Hifz & Dawa institutions across Pre-Finale Gateways 1, 2 & 3 and the Grand Finale."
  >
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {[
        { title: 'Hifz & Dawa Sectors', desc: '40 Hifz colleges compete across Gateway 1 (Azhiyur · Dec 26), Gateway 2 (Athinhal · Jan 10), and Gateway 3 (Alakkode · Jan 17), with top 3 advancing to the Nandi Grand Finale.' },
        { title: 'Anonymous Code-Letter Judging', desc: 'Every stage and off-stage entry is judged strictly by anonymous Code Letter, ensuring 100% impartiality.' },
        { title: '28 Official Programs', desc: '11 Junior (under 12), 10 Senior (under 15), and 7 General competitions spanning Qiraath, Hifz, Oratory, Songs, Calligraphy & Quiz.' },
      ].map((card) => (
        <div key={card.title} className="rounded-2xl border border-white/10 bg-[#0B1430] p-6 space-y-2">
          <h3 className="font-heading text-xl font-semibold text-[#38BDF8]">{card.title}</h3>
          <p className="text-sm text-slate-300 leading-relaxed">{card.desc}</p>
        </div>
      ))}
    </div>
  </PageShell>
)

export const ThemePage: React.FC = () => (
  <PageShell
    eyebrow="Official Brand Identity"
    title="THANAFUS 7.0 — Unlimited Data : 1G Support"
    subtitle="Official THANAFUS 7.0 Inter-Collegiate Fest 2026–27 color palette and visual identity."
  >
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
      {[
        { name: 'Royal Navy (Primary)', hex: '#1E2A78' },
        { name: 'Coral Orange (1G Wave)', hex: '#E85432' },
        { name: 'Sky Cyan (Data Book)', hex: '#1D9FD8' },
        { name: 'Golden Star (Accent)', hex: '#F5A623' },
        { name: 'Deep Space Canvas', hex: '#070D1F' },
        { name: 'Elevated Navy Surface', hex: '#0B1430' },
        { name: 'Charcoal Ink', hex: '#18181B' },
        { name: 'Crisp White', hex: '#FFFFFF' },
      ].map((swatch) => (
        <div key={swatch.hex} className="rounded-xl border border-white/15 overflow-hidden bg-[#0B1430]">
          <div className="h-24 border-b border-white/10" style={{ backgroundColor: swatch.hex }} />
          <div className="p-4">
            <p className="text-sm font-bold">{swatch.name}</p>
            <p className="text-xs text-[#38BDF8] font-mono">{swatch.hex}</p>
          </div>
        </div>
      ))}
    </div>
  </PageShell>
)

export const RulesPage: React.FC = () => (
  <PageShell
    eyebrow="Official Bylaws (2026–27)"
    title="THANAFUS 7.0 Rules & Eligibility"
    subtitle="Official rules from the THANAFUS Hifz Manual Final 26–27."
  >
    <div className="space-y-4">
      {[
        'Only students from institutions affiliated with CDIC that have remitted at least 80% of the CDSF working fund are eligible.',
        'Hifz Pre-Finale runs across Gateway 1 (Azhiyur), Gateway 2 (Athinhal), and Gateway 3 (Alakkode); 1st, 2nd & 3rd qualify for the Grand Finale at Nandi.',
        'Age categories: Junior (up to 12 yrs, born on/after 01-01-2015) and Senior (up to 15 yrs, born 01-01-2012 to 31-12-2014). Official birth/Aadhaar proof required at registration.',
        'Each participant may enter at most 4 individual items and 3 group items; only 1 entry per college per item in Hifz.',
        'Grading & Points: Grade A (80%+) = 5 pts, Grade B (65–79%) = 3 pts, Grade C (50–64%) = 1 pt. Individual positions: 5, 3, 1; Group positions: 10, 5, 3.',
        'Overtime penalty: 1 mark deducted per 10 seconds over allotted time. Written appeals require ₹500 fee within 30 minutes of result announcement.',
      ].map((rule, i) => (
        <div key={i} className="rounded-2xl border border-white/10 bg-[#0B1430] p-5 flex gap-4 items-start">
          <span className="font-display font-bold text-[#F5A623]">0{i + 1}</span>
          <p className="text-sm text-slate-200 leading-relaxed">{rule}</p>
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
          <div key={c.id} className="rounded-2xl border border-[#38BDF8]/20 bg-[#0B1430] p-6 space-y-3">
            <div className="flex items-center justify-between">
              <Users className="w-5 h-5 text-[#38BDF8]" />
              <StatusBadge label={`${c.memberCount} Volunteers`} variant="gold" />
            </div>
            <h3 className="font-heading text-xl font-bold">{c.name} Committee</h3>
            <p className="text-xs text-[#8E8E86] leading-relaxed">{c.description}</p>
            <div className="pt-3 border-t border-[#38BDF8]/15 text-xs space-y-1">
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
            <div key={res.id} className="rounded-2xl border border-[#38BDF8]/20 bg-[#0B1430] p-6 flex items-center justify-between gap-4">
              <div>
                <StatusBadge label={res.format} variant={isCsv ? 'green' : 'muted'} />
                <h3 className="mt-2 font-heading text-lg font-semibold">{res.title}</h3>
                <p className="text-xs text-[#8E8E86] mt-1">{res.category} • {res.size} • Updated {res.updated}</p>
              </div>
              <button
                type="button"
                onClick={() => (isCsv ? handleCsvTemplate() : showToast(`Simulated PDF preview for "${res.title}"`))}
                className="rounded-xl bg-[#38BDF8] text-[#090D1F] px-4 py-2.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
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
            <div key={item.label} className="rounded-2xl border border-[#38BDF8]/20 bg-[#0B1430] p-5 flex items-center gap-4">
              <item.icon className="w-5 h-5 text-[#38BDF8] shrink-0" />
              <div>
                <p className="text-xs text-[#8E8E86]">{item.label}</p>
                <p className="text-sm font-medium">{item.val}</p>
              </div>
            </div>
          ))}
        </div>
        <form onSubmit={handleSubmit} className="lg:col-span-7 rounded-2xl border border-[#38BDF8]/20 bg-[#0B1430] p-6 space-y-4">
          <h3 className="font-heading text-xl font-semibold">Send a Demo Message</h3>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your Name / College"
            className="w-full rounded-xl border border-[#38BDF8]/20 bg-[#070D1F] px-4 py-2.5 text-sm outline-none focus:border-[#38BDF8]"
          />
          <textarea
            required
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Inquiry or feedback..."
            className="w-full rounded-xl border border-[#38BDF8]/20 bg-[#070D1F] px-4 py-2.5 text-sm outline-none focus:border-[#38BDF8]"
          />
          <button type="submit" className="rounded-full bg-[#38BDF8] text-[#090D1F] px-6 py-2.5 text-sm font-semibold cursor-pointer">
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
          className="w-full rounded-full border border-[#38BDF8]/25 bg-[#0B1430] pl-10 pr-4 py-2.5 text-sm outline-none focus:border-[#38BDF8]"
        />
      </div>
      <div className="space-y-4">
        {filtered.map((item) => (
          <div key={item.q} className="rounded-2xl border border-[#38BDF8]/20 bg-[#0B1430] p-6 space-y-2">
            <h3 className="font-heading text-lg font-semibold text-[#38BDF8] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0" /> {item.q}
            </h3>
            <p className="text-sm text-[#8E8E86] leading-relaxed">{item.a}</p>
          </div>
        ))}
      </div>
    </PageShell>
  )
}
