import React, { useEffect, useMemo, useState } from 'react'
import { Award, Download, Eye, RefreshCw, Sparkles, Upload, X } from 'lucide-react'
import { useFestStore } from '@/store/useFestStore'
import { cachedPhoto, fetchCollegePhotos } from '@/lib/participantPhotos'
import { useCollegePhotos } from '@/lib/useCollegePhotos'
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

export const WinnerModelTemplatesSection: React.FC<{
  light: boolean
  templates: Record<WinnerPlace, string>
  onUpload: (place: WinnerPlace, file: File | undefined) => void
  onReset: (place: WinnerPlace) => void
  onPreview?: (place: WinnerPlace) => void
  onOpenGenerated?: () => void
}> = ({ light, templates, onUpload, onReset, onPreview, onOpenGenerated }) => {
  const card = cn('rounded-3xl p-5', light ? 'tf-card-light' : 'tf-card-dark')
  const muted = light ? 'text-zinc-500' : 'text-zinc-400'
  return (
    <div className={card}>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="font-heading text-lg font-semibold flex items-center gap-2">
            <Award className="w-5 h-5 text-[#FCD34D]" />
            Winner Model Posters — 1st / 2nd / 3rd Place Upload
          </h2>
          <p className={cn('text-xs mt-0.5', muted)}>
            Upload or replace separate model posters for 1st, 2nd &amp; 3rd prize. Published results auto-fill photo, Name &amp; Program Name.
          </p>
        </div>
        {onOpenGenerated && (
          <button
            type="button"
            onClick={onOpenGenerated}
            className="rounded-full bg-[#C4B5FD]/15 border border-[#C4B5FD]/35 text-[#C4B5FD] px-3.5 py-1.5 text-xs font-semibold cursor-pointer hover:bg-[#C4B5FD]/25 transition"
          >
            View Auto-Generated Posters →
          </button>
        )}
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
              <div className="aspect-[3/4] max-h-56 mx-auto rounded-xl overflow-hidden bg-black/30 flex items-center justify-center">
                <img src={templates[place]} alt={meta.title} className="w-full h-full object-contain" />
              </div>
              <div className="flex items-center justify-between gap-1.5">
                <label className="flex-1 rounded-xl bg-gradient-to-r from-[#C4B5FD] to-[#38BDF8] text-[#111015] px-2.5 py-2 text-[11px] font-bold text-center cursor-pointer inline-flex items-center justify-center gap-1.5 hover:opacity-95 transition">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => onUpload(place, e.target.files?.[0])}
                  />
                </label>
                {onPreview && (
                  <button
                    type="button"
                    onClick={() => onPreview(place)}
                    title="Preview with sample Name & Program"
                    className="rounded-xl border border-[#C4B5FD]/40 bg-[#C4B5FD]/10 text-[#C4B5FD] px-2.5 py-2 text-[11px] font-semibold hover:bg-[#C4B5FD]/20 cursor-pointer inline-flex items-center gap-1"
                  >
                    <Eye className="w-3.5 h-3.5" /> Preview
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onReset(place)}
                  title="Reset to default template"
                  className="rounded-xl border border-white/15 px-2.5 py-2 text-[11px] hover:bg-white/[0.06] cursor-pointer inline-flex items-center gap-1"
                >
                  <RefreshCw className="w-3 h-3" /> Default
                </button>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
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
  const [modalPreview, setModalPreview] = useState<{ place: WinnerPlace; url: string } | null>(null)

  useCollegePhotos(colleges.map((c) => c.id))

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
          photoUrl: part?.photoUrl || (firstPid ? cachedPhoto(firstPid) : undefined),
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

  const handlePreviewTemplate = async (place: WinnerPlace) => {
    try {
      const sampleWinner =
        winners.find(
          (w) => w.place === place && Boolean(w.photoUrl || (w.participantId && cachedPhoto(w.participantId)))
        ) || winners.find((w) => w.place === place)

      let previewPhoto =
        sampleWinner?.photoUrl || (sampleWinner?.participantId ? cachedPhoto(sampleWinner.participantId) : undefined)
      let previewParticipantId = sampleWinner?.participantId
      let previewName = sampleWinner?.studentName
      const previewProgram = sampleWinner?.programName
      let previewCollege = sampleWinner?.collegeName

      if (!previewPhoto) {
        let photoStudent = participants.find((p) => Boolean(p.photoUrl || cachedPhoto(p.id)))
        if (!photoStudent) {
          for (const col of colleges) {
            const photoMap = await fetchCollegePhotos(col.id)
            if (photoMap) {
              const foundId = Object.keys(photoMap).find((id) => Boolean(photoMap[id]))
              if (foundId) {
                photoStudent = participants.find((p) => p.id === foundId)
                if (photoStudent) {
                  previewPhoto = photoMap[foundId]
                  break
                }
              }
            }
          }
        }
        if (photoStudent) {
          previewPhoto = previewPhoto || photoStudent.photoUrl || cachedPhoto(photoStudent.id)
          if (!sampleWinner) {
            previewParticipantId = photoStudent.id
            previewName = photoStudent.fullName
            const col = colleges.find((c) => c.id === photoStudent!.collegeId)
            previewCollege = col?.shortName || col?.name || 'Darul Furqan Academy'
          }
        }
      }

      const url = await generateWinnerPosterDataUrl({
        place,
        studentName: previewName || 'MUHAMMED RASHID',
        programName: previewProgram || 'QIRAATH (JUNIOR)',
        collegeName: previewCollege || 'Darul Furqan Academy',
        participantId: previewParticipantId,
        photoUrl: previewPhoto,
        templateOverride: templates[place],
      })
      setModalPreview({ place, url })
    } catch {
      showToast('Could not render poster preview')
    }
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
      <WinnerModelTemplatesSection
        light={light}
        templates={templates}
        onUpload={handleTemplateUpload}
        onReset={handleResetTemplate}
        onPreview={handlePreviewTemplate}
      />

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

      {modalPreview && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setModalPreview(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={cn(
              'w-full max-w-md rounded-3xl border p-5 space-y-4 shadow-2xl',
              light ? 'bg-white border-zinc-200 text-zinc-900' : 'bg-[#17161B] border-white/15 text-zinc-100'
            )}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-heading text-base font-semibold">
                  {PLACE_META[modalPreview.place].title} Preview
                </h3>
                <p className={cn('text-[11px]', muted)}>
                  Sample layout with automatic photo, Name &amp; Program Name
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalPreview(null)}
                className="p-1.5 rounded-full hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="rounded-2xl overflow-hidden bg-black/40 border border-white/10">
              <img src={modalPreview.url} alt="Poster Preview" className="w-full h-auto max-h-[65vh] object-contain mx-auto" />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalPreview(null)}
                className="rounded-xl border border-white/15 px-4 py-2 text-xs font-medium cursor-pointer"
              >
                Close
              </button>
              <a
                href={modalPreview.url}
                download={`winner-poster-preview-${modalPreview.place}.png`}
                className="rounded-xl bg-gradient-to-r from-[#C4B5FD] to-[#38BDF8] text-[#111015] px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                Download Sample
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
