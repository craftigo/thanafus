import React, { useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowUpRight, Lock, Share2, X } from 'lucide-react'
import { useFestStore } from '@/store/useFestStore'
import type { CommitteeMember } from '@/types'
import { cn } from '@/utils/cn'

export function normalizeSocialHref(
  kind: 'instagram' | 'linkedin' | 'whatsapp' | 'email' | 'phone' | 'facebook',
  rawValue: string,
): string {
  const v = rawValue.trim()
  if (!v) return '#'
  if (kind === 'email') return v.startsWith('mailto:') ? v : `mailto:${v}`
  if (kind === 'phone') return v.startsWith('tel:') ? v : `tel:${v.replace(/[^+\d]/g, '')}`
  if (kind === 'whatsapp') {
    if (/^https?:\/\//i.test(v)) return v
    const digits = v.replace(/\D/g, '')
    return `https://wa.me/${digits}`
  }
  if (/^https?:\/\//i.test(v)) return v
  const clean = v.replace(/^@/, '')
  if (kind === 'instagram') return `https://instagram.com/${clean}`
  if (kind === 'linkedin') {
    return clean.includes('linkedin.com') ? `https://${clean}` : `https://linkedin.com/in/${clean}`
  }
  if (kind === 'facebook') {
    return clean.includes('facebook.com') ? `https://${clean}` : `https://facebook.com/${clean}`
  }
  return v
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

interface EditorialProfileProps {
  member: CommitteeMember
  onClose?: () => void
  isPreview?: boolean
}

export const CommitteeEditorialProfile: React.FC<EditorialProfileProps> = ({
  member,
  onClose,
  isPreview = false,
}) => {
  const showToast = useFestStore((s) => s.showToast)
  const accent = member.accentColor || '#E11D48'

  const shareUrl = useMemo(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : ''
    return `${origin}/committee/${member.slug}`
  }, [member.slug])

  const handleShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${member.fullName} — ${member.role}`,
          text: `${member.fullName} (${member.role}) • THANAFUS 7.0`,
          url: shareUrl,
        })
        return
      }
    } catch {
      // Fallback to clipboard copy
    }
    try {
      await navigator.clipboard.writeText(shareUrl)
      showToast('Profile link copied to clipboard')
    } catch {
      showToast(`Share URL: ${shareUrl}`)
    }
  }

  const socialRows = (
    [
      { key: 'instagram', label: 'INSTAGRAM', value: member.socials.instagram.isPublic ? member.socials.instagram.value.trim() : '' },
      { key: 'linkedin', label: 'LINKEDIN', value: member.socials.linkedin.isPublic ? member.socials.linkedin.value.trim() : '' },
      { key: 'whatsapp', label: 'WHATSAPP', value: member.socials.whatsapp.isPublic ? member.socials.whatsapp.value.trim() : '' },
      { key: 'email', label: 'EMAIL', value: member.socials.email.isPublic ? member.socials.email.value.trim() : '' },
      { key: 'phone', label: 'PHONE', value: member.socials.phone.isPublic ? member.socials.phone.value.trim() : '' },
      { key: 'facebook', label: 'FACEBOOK', value: member.socials.facebook.isPublic ? member.socials.facebook.value.trim() : '' },
    ] as const
  ).filter((row) => Boolean(row.value))

  const publicCustomFields = (member.customFields || []).filter(
    (f) => f.isPublic && f.label.trim() && f.value.trim(),
  )

  if (!isPreview && !member.isPublic) {
    return (
      <div className="min-h-screen bg-[#0A0A0C] text-white flex flex-col items-center justify-center px-6 text-center">
        <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-5">
          <Lock className="w-7 h-7 text-white/60" />
        </div>
        <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-white/45 mb-2">
          THANAFUS 7.0 • Committee Directory
        </p>
        <h1 className="font-heading text-2xl sm:text-3xl font-extrabold uppercase tracking-tight">
          Profile Currently Unavailable
        </h1>
        <p className="text-sm text-white/55 mt-3 max-w-md">
          This committee member profile is currently set to private by the festival administration.
        </p>
        <Link
          to="/login"
          className="mt-8 rounded-full border border-white/20 hover:bg-white/10 px-6 py-2.5 text-xs font-semibold uppercase tracking-wider transition"
        >
          Back to Portal
        </Link>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#0A0A0C] text-[#F5F5F7] selection:bg-white/20">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-[#0A0A0C]/90 backdrop-blur-md border-b border-white/10">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <Link to={isPreview ? '#' : '/login'} onClick={(e) => isPreview && e.preventDefault()} className="flex items-center gap-3">
            <img
              src="/images/tanafus-logo.png"
              alt="THANAFUS 7.0"
              className="h-9 w-auto rounded-lg bg-white px-2 py-1 object-contain"
              onError={(e) => {
                ;(e.currentTarget as HTMLImageElement).style.display = 'none'
              }}
            />
            <div className="leading-none hidden sm:block">
              <p className="font-heading text-xs font-extrabold tracking-[0.18em] uppercase text-white">
                THANAFUS 7.0
              </p>
              <p className="text-[10px] tracking-[0.22em] uppercase text-white/45 mt-1">
                OFFICIAL COMMITTEE
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-2.5">
            {isPreview && onClose && (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/5 hover:bg-white/15 px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-white transition cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Close Preview
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleShare()}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-transparent hover:bg-white/10 px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-white transition cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              Share
            </button>
          </div>
        </div>
      </header>

      {/* Main Editorial Content */}
      <main className="max-w-5xl mx-auto px-5 sm:px-8 py-10 sm:py-16 space-y-14 sm:space-y-20">
        {/* Hero Split */}
        <section className="grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-12 items-start">
          <div className="md:col-span-7 space-y-5">
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.28em]">
              <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: accent }} />
              <span className="text-white/75">{member.category}</span>
              {isPreview && !member.isPublic && (
                <span className="ml-2 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 px-2.5 py-0.5 text-[10px] tracking-wider">
                  Private Draft
                </span>
              )}
            </div>

            <h1 className="font-display font-black uppercase text-white leading-[0.9] tracking-tight text-5xl sm:text-6xl lg:text-7xl break-words">
              {member.fullName || 'UNTITLED MEMBER'}
            </h1>

            <p
              className="font-heading font-extrabold uppercase tracking-wide text-xl sm:text-2xl lg:text-3xl pt-1"
              style={{ color: accent }}
            >
              {member.role || 'COMMITTEE MEMBER'}
            </p>
          </div>

          <div className="md:col-span-5 flex md:justify-end">
            <div
              className="relative w-full max-w-[340px] aspect-[3/4] rounded-xl overflow-hidden bg-[#151519] shadow-2xl border border-white/10"
              style={{ borderBottomWidth: '4px', borderBottomColor: accent }}
            >
              {member.photoUrl ? (
                <img
                  src={member.photoUrl}
                  alt={member.fullName}
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#1C1C24] to-[#0E0E12]">
                  <span
                    className="font-display text-7xl font-black tracking-tight opacity-85"
                    style={{ color: accent }}
                  >
                    {initialsFromName(member.fullName)}
                  </span>
                  <span className="text-[10px] uppercase tracking-[0.28em] text-white/40 mt-4">
                    Editorial Portrait
                  </span>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Full-width Clickable Social & Contact Rows */}
        {socialRows.length > 0 && (
          <section className="border-t border-white/15">
            {socialRows.map((row) => {
              const href = normalizeSocialHref(row.key, row.value)
              const isExternal = href.startsWith('http')
              return (
                <a
                  key={row.key}
                  href={href}
                  target={isExternal ? '_blank' : undefined}
                  rel={isExternal ? 'noopener noreferrer' : undefined}
                  className="group flex items-center justify-between gap-4 py-6 sm:py-7 border-b border-white/15 transition-colors hover:bg-white/[0.025] px-1"
                >
                  <div className="min-w-0">
                    <p className="font-display font-black uppercase tracking-tight text-3xl sm:text-4xl lg:text-5xl text-white group-hover:translate-x-1 transition-transform">
                      {row.label}
                    </p>
                    <p className="text-xs text-white/40 mt-1 truncate">{row.value}</p>
                  </div>
                  <span
                    className={cn(
                      'w-12 h-12 sm:w-14 sm:h-14 rounded-full border flex items-center justify-center shrink-0 transition-all duration-200 group-hover:scale-105',
                    )}
                    style={{ borderColor: `${accent}88`, color: accent }}
                  >
                    <ArrowUpRight className="w-5 h-5 sm:w-6 sm:h-6 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </span>
                </a>
              )
            })}
          </section>
        )}

        {/* Custom Editorial Fields */}
        {publicCustomFields.length > 0 && (
          <section className="space-y-4">
            <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-white/45">
              Information
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {publicCustomFields.map((field) => (
                <div
                  key={field.id}
                  className="rounded-2xl border border-white/10 bg-white/[0.03] px-5 py-4"
                >
                  <p className="text-[10px] font-bold uppercase tracking-[0.22em]" style={{ color: accent }}>
                    {field.label}
                  </p>
                  <p className="font-heading text-base font-bold text-white mt-1.5 break-words">
                    {field.value}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Minimal Editorial Footer */}
        <footer className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-[11px] uppercase tracking-[0.2em] text-white/35">
          <span>THANAFUS 7.0 • 2026–27</span>
          <span>Unlimited Data : 1G Support</span>
        </footer>
      </main>
    </div>
  )
}

export const CommitteeProfilePage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>()
  const committeeMembers = useFestStore((s) => s.committeeMembers)

  const member = useMemo(
    () =>
      committeeMembers.find(
        (m) => m.slug.toLowerCase() === (slug || '').toLowerCase() || m.id === slug,
      ),
    [committeeMembers, slug],
  )

  if (!member) {
    return (
      <div className="min-h-screen bg-[#0A0A0C] text-white flex flex-col items-center justify-center px-6 text-center">
        <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-[#E11D48] mb-2">
          THANAFUS 7.0
        </p>
        <h1 className="font-heading text-3xl font-extrabold uppercase tracking-tight">
          Committee Profile Not Found
        </h1>
        <p className="text-sm text-white/55 mt-3 max-w-md">
          The QR code or profile link <span className="font-mono text-white/80">/{slug}</span> does not match any active committee member.
        </p>
        <Link
          to="/login"
          className="mt-8 rounded-full border border-white/20 hover:bg-white/10 px-6 py-2.5 text-xs font-semibold uppercase tracking-wider transition"
        >
          Return to Portal
        </Link>
      </div>
    )
  }

  return <CommitteeEditorialProfile member={member} />
}
