import React, { useEffect, useMemo, useState } from 'react'
import { Award, Download, RefreshCw, Sparkles, Upload } from 'lucide-react'
import { useFestStore } from '@/store/useFestStore'
import {
  DEFAULT_WINNER_POSTERS,
  downloadWinnerPoster,
  generateWinnerPosterDataUrl,
  loadWinnerPosterTemplates,
  saveWinnerPosterTemplates,
  type WinnerPlace,
} from '@/utils/winnerPoster'
import { cn } from '@/utils/cn'

interface ResolvedWinnerItem {
  key: string
  eventId: string
  programName: string
  eventCode: string
  gateway: string
  place: WinnerPlace
  studentName: string
  collegeName: string
  participantId?: string
  photoUrl?: string
}

const PLACE_META: Record<WinnerPlace, { title: string; badge: string; badgeCls: string }> = {
  1: { title: '1st Place Poster', badge: '1st Prize • Gold', badgeCls: 'bg-[#FCD34D]/20 text-[#FCD34D] border-[#FCD34D]/40' },
  2: { title: '2nd Place Poster', badge: '2nd Prize • Silver', badgeCls: 'bg-slate-300/20 text-slate-200 border-slate-300/40' },
  3: { title: '3rd Place Poster', badge: '3rd Prize • Bronze', badgeCls: 'bg-amber-600/25 text-amber-300 border-amber-500/40' },
}

export const WinnerPostersPanel: React.FC<{ light: boolean }> = ({ light }) => {
  const events = useFestStore((s) => s.events)
  const scores = useFestStore((s) => s.scores)
  const registrations = useFestStore((s) => s.registrations)
  const participants = useFestStore((s) => s.participants)
  const colleges = useFestStore((s) => s.colleges)
  const addMediaPost = useFestStore((s) => s.addMediaPost)
  const showToast = useFestStore((s) => s.showToast)

  const [templates, setTemplates] = useState<Record<WinnerPlace, string>>(loadWinnerPosterTemplates)
  const [previews, setPreviews] = useState<Record<string, string>>({})
  const [busyKey, setBusyKey] = useState<string | null>(null)

  const winners = useMemo<ResolvedWinnerItem[]>(() => {
    const publishedEvents = events.filter((e) => e.resultsPublished)
    const list: ResolvedWinnerItem[] = []
    for (const ev of publishedEvents) {
      const evScores = scores
        .filter((s) => s.eventId === ev.id && (s.position === 1 || s.position === 2 || s.position === 3))
        .sort((a, b) => (a.position ?? 9) - (b.position ?? 9))

      for (const sc of evScores) {
        const place = sc.position as WinnerPlace
        const reg = registrations.find((r) => r.id === sc.registrationId)
        const col = colleges.find((c) => c.id === sc.collegeId)
        const firstPid = reg?.participantIds?.[0]
        const part = firstPid ? participants.find((p) => p.id === firstPid) : undefined
        const studentName =
          (reg?.participantIds || [])
            .map((pid) => participants.find((p) => p.id === pid)?.fullName)
            .filter(Boolean)
            .join(', ') ||
          reg?.teamName ||
          col?.shortName ||
          'Winner'

        list.push({
          key: `${ev.id}-${sc.id}`,
          eventId: ev.id,
          programName: ev.title,
          eventCode: ev.code,
          gateway: sc.gateway || col?.district || 'Gateway 1 · Azhiyur',
          place,
          studentName,
          collegeName: col?.shortName || col?.name || '',
          participantId: firstPid,
          photoUrl: part?.photoUrl,
        })
      }
    }
    return list
  }, [colleges, events, participants, registrations, scores])

  useEffect(() => {
    let cancelled = false
    const renderPreviews = async () => {
      for (const item of winners.slice(0, 12)) {
        try {
          const url = await generateWinnerPosterDataUrl({
            place: item.place,
            studentName: item.studentName,
            programName: item.programName,
            collegeName: item.collegeName,
            participantId: item.participantId,
            photoUrl: item.photoUrl,
            templateOverride: templates[item.place],
          })
          if (!cancelled) {
            setPreviews((prev) => ({ ...prev, [item.key]: url }))
          }
        } catch {
          // Skip preview if template fails to decode
        }
      }
    }
    if (winners.length > 0) renderPreviews()
    return () => {
      cancelled = true
    }
  }, [winners, templates])

  const handleTemplateUpload = (place: WinnerPlace, file: File | undefined) => {
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const dataUrl = String(reader.result || '')
      if (!dataUrl) return
      const next = { ...templates, [place]: dataUrl }
      setTemplates(next)
      saveWinnerPosterTemplates(next)
      showToast(`Updated ${PLACE_META[place].title} template`)
    }
    reader.readAsDataURL(file)
  }

  const handleResetTemplate = (place: WinnerPlace) => {
    const next = { ...templates, [place]: DEFAULT_WINNER_POSTERS[place] }
    setTemplates(next)
    saveWinnerPosterTemplates(next)
    showToast(`Reset ${PLACE_META[place].title} to default`)
  }

  const handleDownload = async (item: ResolvedWinnerItem) => {
    setBusyKey(item.key)
    try {
      await downloadWinnerPoster({
        place: item.place,
        studentName: item.studentName,
        programName: item.programName,
        collegeName: item.collegeName,
        participantId: item.participantId,
        photoUrl: item.photoUrl,
        templateOverride: templates[item.place],
      })
      showToast(`Downloaded ${PLACE_META[item.place].title} for ${item.studentName}`)
    } catch {
      showToast('Could not generate poster')
    } finally {
      setBusyKey(null)
    }
  }

  const handleSaveToFeed = async (item: ResolvedWinnerItem) => {
    setBusyKey(item.key)
    try {
      const dataUrl =
        previews[item.key] ||
        (await generateWinnerPosterDataUrl({
          place: item.place,
          studentName: item.studentName,
          programName: item.programName,
          collegeName: item.collegeName,
          participantId: item.participantId,
          photoUrl: item.photoUrl,
          templateOverride: templates[item.place],
        }))
      addMediaPost({
        kind: 'poster',
        title: `${item.place === 1 ? '1st' : item.place === 2 ? '2nd' : '3rd'} Prize — ${item.studentName}`,
        subtitle: item.programName,
        frameId: `winner-${item.place}`,
        frameName: PLACE_META[item.place].title,
        width: 1080,
        height: 1440,
        imageDataUrl: dataUrl,
        status: 'published',
      })
    } finally {
      setBusyKey(null)
    }
  }

  const card = cn('rounded-3xl p-5', light ? 'tf-card-light' : 'tf-card-dark')
  const muted = light ? 'text-zinc-500' : 'text-zinc-400'

  return (
    <div className="space-y-6">
      {/* 3 Official Winner Poster Templates (1st, 2nd, 3rd) */}
      <div className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-heading text-lg font-semibold flex items-center gap-2">
              <Award className="w-5 h-5 text-[#FCD34D]" />
              3 Official Winner Poster Templates (1st / 2nd / 3rd Place)
            </h2>
            <p className={cn('text-xs mt-0.5', muted)}>
              When Admin publishes results, 1st, 2nd &amp; 3rd prize winners automatically get their photo, Name &amp; Program Name placed on the matching poster.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {([1, 2, 3] as WinnerPlace[]).map((place) => {
            const meta = PLACE_META[place]
            return (
              <div
                key={place}
                className={cn(
                  'rounded-2xl border p-3.5 space-y-3',
                  light ? 'border-zinc-200 bg-white' : 'border-white/[0.08] bg-white/[0.02]'
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold">{meta.title}</span>
                  <span className={cn('rounded-full border px-2.5 py-0.5 text-[10px] font-bold', meta.badgeCls)}>
                    {meta.badge}
                  </span>
                </div>
                <div className="aspect-[3/4] rounded-xl overflow-hidden bg-black/30 flex items-center justify-center">
                  <img src={templates[place]} alt={meta.title} className="w-full h-full object-cover" />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <label className="flex-1 rounded-xl border border-white/15 bg-white/[0.05] hover:bg-white/[0.1] px-3 py-1.5 text-[11px] font-semibold text-center cursor-pointer inline-flex items-center justify-center gap-1.5">
                    <Upload className="w-3 h-3 text-[#38BDF8]" />
                    <span>Replace</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleTemplateUpload(place, e.target.files?.[0])}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => handleResetTemplate(place)}
                    title="Reset to default template"
                    className="rounded-xl border border-white/10 px-2.5 py-1.5 text-[11px] hover:bg-white/[0.06] cursor-pointer inline-flex items-center gap-1"
                  >
                    <RefreshCw className="w-3 h-3" /> Default
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Auto-Generated Published Winner Posters */}
      <div className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="font-heading text-base font-semibold flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#C4B5FD]" />
              Auto-Generated Published Winner Posters ({winners.length})
            </h3>
            <p className={cn('text-xs mt-0.5', muted)}>
              Every published 1st, 2nd &amp; 3rd prize winner with automatic student photo, Name &amp; Program Name
            </p>
          </div>
        </div>

        {winners.length === 0 ? (
          <p className={cn('text-xs py-8 text-center', muted)}>
            No published 1st / 2nd / 3rd prize results yet. As soon as Admin publishes a program result, winner posters will appear here automatically.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {winners.map((w) => {
              const meta = PLACE_META[w.place]
              const previewUrl = previews[w.key]
              return (
                <div
                  key={w.key}
                  className={cn(
                    'rounded-2xl border overflow-hidden flex flex-col',
                    light ? 'border-zinc-200 bg-white' : 'border-white/[0.08] bg-white/[0.02]'
                  )}
                >
                  <div className="aspect-[3/4] bg-black/40 flex items-center justify-center overflow-hidden">
                    {previewUrl ? (
                      <img src={previewUrl} alt={`${w.studentName} ${meta.title}`} className="w-full h-full object-cover" />
                    ) : (
                      <span className={cn('text-xs', muted)}>Generating poster...</span>
                    )}
                  </div>
                  <div className="p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className={cn('rounded-full border px-2 py-0.5 text-[10px] font-bold', meta.badgeCls)}>
                        {meta.badge}
                      </span>
                      <span className={cn('text-[10px] font-mono', muted)}>{w.eventCode}</span>
                    </div>
                    <div>
                      <h4 className="font-semibold text-xs truncate">{w.studentName}</h4>
                      <p className={cn('text-[11px] truncate', muted)}>
                        {w.programName} {w.collegeName ? `• ${w.collegeName}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={busyKey === w.key}
                        onClick={() => handleDownload(w)}
                        className="flex-1 rounded-xl bg-gradient-to-r from-[#C4B5FD] to-[#38BDF8] text-[#111015] py-2 text-xs font-bold cursor-pointer inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download
                      </button>
                      <button
                        type="button"
                        disabled={busyKey === w.key}
                        onClick={() => handleSaveToFeed(w)}
                        className="rounded-xl border border-white/15 px-3 py-2 text-[11px] font-semibold hover:bg-white/[0.06] cursor-pointer disabled:opacity-50"
                      >
                        Publish
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
