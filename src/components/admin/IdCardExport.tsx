import React, { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { fetchParticipantPhoto } from '@/lib/participantPhotos'
import type { College, EventItem, Participant, Registration } from '@/types'
import {
  IdCardPrintSheet,
  ParticipantIdCard,
  buildIdCardValues,
  type IdCardValues,
} from '@/components/admin/ParticipantIdCard'
import '@/styles/idcard.css'

/**
 * One place that turns a list of students into printed cards.
 *
 * Both the admin screen and the college leader's screen use this: the caller decides
 * which students are in scope, and this loads their photos, lays the fields out and
 * sends an A3 sheet of front-and-back pairs to the printer. Printing is the browser's
 * own print path at full size, so the sheet is vector text and the artwork is the
 * full-resolution image, not a screenshot.
 */

export interface IdCardExportProps {
  /** Who the cards are for, e.g. "Gateway 1 · Azhiyur" or a college's name. */
  scopeLabel: string
  students: Participant[]
  colleges: College[]
  registrations: Registration[]
  events: EventItem[]
}

/** A3: 297 x 420 mm. Two pairs across, four down, at 62 mm a card. */
const PER_SHEET = 8

export const IdCardExport: React.FC<IdCardExportProps> = ({
  scopeLabel,
  students,
  colleges,
  registrations,
  events,
}) => {
  const [selectedId, setSelectedId] = useState<string>('')
  const [side, setSide] = useState<'front' | 'back'>('front')
  const [query, setQuery] = useState('')
  const [photos, setPhotos] = useState<Record<string, string | null>>({})
  const [printing, setPrinting] = useState(false)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const printCards = useRef<{ values: IdCardValues; photo?: string | null }[]>([])

  const collegeById = useMemo(() => new Map(colleges.map((c) => [c.id, c])), [colleges])
  const valuesFor = useMemo(
    () => (participant: Participant) =>
      buildIdCardValues(participant, collegeById.get(participant.collegeId), registrations, events),
    [collegeById, registrations, events],
  )

  const sorted = useMemo(
    () => [...students].sort((a, b) => (a.fullName || '').localeCompare(b.fullName || '')),
    [students],
  )
  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return sorted
    return sorted.filter(
      (p) =>
        p.fullName?.toLowerCase().includes(needle) ||
        p.codeLetter?.toLowerCase().includes(needle) ||
        (collegeById.get(p.collegeId)?.shortName ?? '').toLowerCase().includes(needle),
    )
  }, [sorted, query, collegeById])

  const person = shown.find((p) => p.id === selectedId) ?? shown[0]

  // One student's photo, fetched when they are shown.
  useEffect(() => {
    if (!person || photos[person.id] !== undefined) return
    let live = true
    fetchParticipantPhoto(person.id).then((photo) => {
      if (live) setPhotos((prev) => ({ ...prev, [person.id]: photo }))
    })
    return () => {
      live = false
    }
  }, [person, photos])

  const missingFields = person ? valuesFor(person).missing : []

  const withPhotos = async (list: Participant[]) => {
    const out: { values: IdCardValues; photo?: string | null }[] = []
    let done = 0
    setProgress({ done: 0, total: list.length })
    for (const student of list) {
      let photo = photos[student.id]
      if (photo === undefined) {
        photo = await fetchParticipantPhoto(student.id)
        setPhotos((prev) => ({ ...prev, [student.id]: photo ?? null }))
      }
      out.push({ values: valuesFor(student), photo: photo ?? null })
      done += 1
      setProgress({ done, total: list.length })
    }
    return out
  }

  const print = async (list: Participant[]) => {
    if (list.length === 0) return
    printCards.current = await withPhotos(list)
    // The artwork is an image; wait for it so no card prints without its design.
    await Promise.all(
      ['/idcard/card-front.png', '/idcard/card-back.png'].map(
        (src) =>
          new Promise<void>((resolve) => {
            const img = new Image()
            img.onload = () => resolve()
            img.onerror = () => resolve()
            img.src = src
          }),
      ),
    )
    setProgress(null)
    setPrinting(true)
  }

  // Once the sheet is on the page, hand it to the browser's print dialog.
  useEffect(() => {
    if (!printing) return
    const after = () => setPrinting(false)
    window.addEventListener('afterprint', after)
    const timer = window.setTimeout(() => window.print(), 350)
    return () => {
      window.removeEventListener('afterprint', after)
      window.clearTimeout(timer)
    }
  }, [printing])

  const sheets = Math.ceil(students.length / PER_SHEET)

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-[240px] flex-1">
          <label className="text-xs opacity-70 block mb-1">Student ({students.length} in {scopeLabel})</label>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, code letter or college"
            className="w-full rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm mb-2"
          />
          <select
            value={person?.id ?? ''}
            onChange={(e) => setSelectedId(e.target.value)}
            className="w-full rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm"
          >
            {shown.length === 0 && <option value="">No students in this scope</option>}
            {shown.slice(0, 400).map((p) => (
              <option key={p.id} value={p.id} className="text-black">
                {p.codeLetter ? `${p.codeLetter} — ` : ''}{p.fullName}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={() => setSide(side === 'front' ? 'back' : 'front')}
          className="rounded-xl border border-current/20 px-4 py-2 text-xs cursor-pointer"
        >
          Show {side === 'front' ? 'back' : 'front'}
        </button>
        <button
          type="button"
          onClick={() => print(person ? [person] : [])}
          disabled={!person || progress !== null}
          className="rounded-xl bg-[#38BDF8] text-[#111015] px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-40"
        >
          Print this card
        </button>
        <button
          type="button"
          onClick={() => print(shown)}
          disabled={shown.length === 0 || progress !== null}
          className="rounded-xl bg-[#FF4D2E] text-white px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-40"
        >
          Export all {shown.length} on A3 ({Math.ceil(shown.length / PER_SHEET)} sheet{Math.ceil(shown.length / PER_SHEET) === 1 ? '' : 's'})
        </button>
      </div>

      {progress && (
        <p className="text-xs opacity-70">Loading photos {progress.done} of {progress.total}…</p>
      )}

      {person && (
        <div className="flex flex-wrap items-start gap-6">
          <div className="rounded-2xl border border-current/15 p-3">
            <ParticipantIdCard side={side} values={valuesFor(person)} photo={photos[person.id] ?? null} widthMm={78} />
          </div>
          <div className="text-xs space-y-1.5 opacity-80 max-w-sm">
            <p><span className="opacity-60">Participant:</span> {valuesFor(person).name || '—'}</p>
            <p><span className="opacity-60">Category:</span> {valuesFor(person).category || '—'}</p>
            <p><span className="opacity-60">Chest Number:</span> {valuesFor(person).codeLetter || '—'}</p>
            <p><span className="opacity-60">College:</span> {valuesFor(person).college || '—'}</p>
            <p><span className="opacity-60">Item:</span> {valuesFor(person).items || '—'}</p>
            <p className="pt-1">
              <span className="opacity-60">Photo:</span>{' '}
              {photos[person.id] ? 'on file' : photos[person.id] === null ? 'not on file — the box prints "NO PHOTO"' : 'loading…'}
            </p>
            {missingFields.length > 0 && (
              <p className="text-amber-500">
                Nothing in the record for: {missingFields.join(', ')}. The card leaves those blank.
              </p>
            )}
          </div>
        </div>
      )}

      <p className="text-[11px] opacity-60">
        The export is an A3 sheet of front-and-back pairs, {PER_SHEET} students a sheet ({sheets} sheet{sheets === 1 ? '' : 's'} for
        this scope). Choose "Save as PDF" in the print dialog to keep it at full size.
      </p>

      {printing &&
        createPortal(
          <div className="idcard-print-portal">
            <IdCardPrintSheet cards={printCards.current} perPage={PER_SHEET} />
          </div>,
          document.body,
        )}
    </div>
  )
}
