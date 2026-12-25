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

/** A3: 297 x 420 mm. Two cards across, five down, at 120 mm a card. */
const PER_SHEET = 10

/** Photos are fetched this many at a time. */
const PHOTO_CONCURRENCY = 6

/** A photo that has not come back by then is left out instead of holding the export. */
const PHOTO_TIMEOUT_MS = 8000

/** The whole photo pass stops after this, so a slow database can never hold the export. */
const PHOTO_BUDGET_MS = 40000

/** Cards put on the page per frame while the sheet is being filled. */
const CARDS_PER_TICK = 10

/**
 * The print header is the page title, and the app's title still carries the old
 * "Phase 01 Demo" wording. The sheet prints under the fest's own name and the gateway
 * it came from instead; the title is put back as soon as the dialog closes.
 */
const FEST_PRINT_TITLE = 'THANAFUS 7.0 — Jamia Darussalam Inter Collegiate Arts Fest 2026-27'

async function mapWithLimit<T>(
  items: T[],
  limit: number,
  run: (item: T, index: number) => Promise<void>,
): Promise<void> {
  let next = 0
  const workers = new Array(Math.min(limit, items.length)).fill(0).map(async () => {
    while (next < items.length) {
      const index = next
      next += 1
      await run(items[index], index)
    }
  })
  await Promise.all(workers)
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => resolve(null), ms)
    promise
      .then((value) => resolve(value))
      .catch(() => resolve(null))
      .finally(() => window.clearTimeout(timer))
  })
}

export const IdCardExport: React.FC<IdCardExportProps> = ({
  scopeLabel,
  students,
  colleges,
  registrations,
  events,
}) => {
  const [selectedId, setSelectedId] = useState<string>('')
  const [query, setQuery] = useState('')
  const [photos, setPhotos] = useState<Record<string, string | null>>({})
  const [printing, setPrinting] = useState(false)
  const [busy, setBusy] = useState(false)
  const [mountedCards, setMountedCards] = useState(0)
  const [ready, setReady] = useState(false)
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
    const out: { values: IdCardValues; photo?: string | null }[] = new Array(list.length)
    // Values are built once for the whole batch instead of on every render.
    const valuesById = new Map(list.map((student) => [student.id, valuesFor(student)]))
    let done = 0
    let lastTick = 0
    const tick = (force = false) => {
      const now = performance.now()
      if (!force && now - lastTick < 150) return
      lastTick = now
      setProgress({ done, total: list.length })
    }
    setProgress({ done: 0, total: list.length })

    // Photos are fetched a few at a time instead of one after another: a college of 40
    // used to wait 40 round trips, and a gateway of 135 waited 135 of them.
    const fetched = new Map<string, string | null>()
    const deadline = performance.now() + PHOTO_BUDGET_MS
    await mapWithLimit(list, PHOTO_CONCURRENCY, async (student, index) => {
      let photo: string | null | undefined = photos[student.id]
      if (photo === undefined) {
        if (fetched.has(student.id)) photo = fetched.get(student.id) ?? null
        else if (performance.now() > deadline) photo = null
        else {
          photo = await withTimeout(
            fetchParticipantPhoto(student.id),
            Math.min(PHOTO_TIMEOUT_MS, Math.max(1000, deadline - performance.now())),
          )
          fetched.set(student.id, photo)
        }
      }
      out[index] = { values: valuesById.get(student.id)!, photo: photo ?? null }
      done += 1
      tick()
    })
    tick(true)
    if (fetched.size > 0) {
      setPhotos((prev) => {
        const next = { ...prev }
        for (const [id, photo] of fetched) next[id] = photo
        return next
      })
    }
    return out.filter(Boolean)
  }

  const titleBefore = useRef<string>('')

  const print = async (list: Participant[]) => {
    if (list.length === 0 || busy) return
    setBusy(true)
    titleBefore.current = document.title
    document.title = `${FEST_PRINT_TITLE} · ${scopeLabel}`
    try {
      printCards.current = await withPhotos(list)
      setProgress(null)
      setMountedCards(0)
      setReady(false)
      setPrinting(true)
    } catch {
      document.title = titleBefore.current
    } finally {
      setBusy(false)
    }
  }

  // The sheet is filled a page at a time so the browser is never asked to lay out and
  // decode hundreds of cards in one go.
  useEffect(() => {
    if (!printing) return
    const total = printCards.current.length
    if (mountedCards >= total) return
    const next = Math.min(total, mountedCards + CARDS_PER_TICK)
    const frame = requestAnimationFrame(() => setMountedCards(next))
    return () => cancelAnimationFrame(frame)
  }, [printing, mountedCards])

  // Print only once every card is on the page and its pictures have decoded.
  useEffect(() => {
    if (!printing) return
    if (mountedCards < printCards.current.length) return
    let cancelled = false
    const run = async () => {
      const images = Array.from(document.querySelectorAll<HTMLImageElement>('.idcard-print-portal img'))
      await Promise.all(
        images.map((img) =>
          img.decode ? img.decode().catch(() => undefined) : Promise.resolve(undefined),
        ),
      )
      if (cancelled) return
      // one frame for the browser to paint the decoded sheet before the dialog opens
      await new Promise((resolve) => requestAnimationFrame(() => resolve(null)))
      if (cancelled) return
      setReady(true)
      // A browser that wants a click for the print dialog gets one from the button
      // below; Chrome opens it here, and either way the sheet is already on the page.
      try {
        window.print()
      } catch {
        /* the button is the fallback */
      }
    }
    const after = () => {
      setPrinting(false)
      setReady(false)
      if (titleBefore.current) document.title = titleBefore.current
    }
    window.addEventListener('afterprint', after)
    void run()
    return () => {
      cancelled = true
      window.removeEventListener('afterprint', after)
    }
  }, [printing, mountedCards])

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
          onClick={() => print(person ? [person] : [])}
          disabled={!person || busy}
          className="rounded-xl bg-[#38BDF8] text-[#111015] px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-40"
        >
          Print this card
        </button>
        <button
          type="button"
          onClick={() => print(shown)}
          disabled={shown.length === 0 || busy}
          className="rounded-xl bg-[#FF4D2E] text-white px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-40"
        >
          Export all {shown.length} on A3 ({Math.ceil(shown.length / PER_SHEET)} sheet{Math.ceil(shown.length / PER_SHEET) === 1 ? '' : 's'})
        </button>
      </div>

      {progress && (
        <p className="text-xs opacity-70">Loading photos {progress.done} of {progress.total}…</p>
      )}

      {printing && ready && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs flex flex-wrap items-center gap-3">
          <span>
            {printCards.current.length} card{printCards.current.length === 1 ? '' : 's'} ready on{' '}
            {Math.ceil(printCards.current.length / PER_SHEET)} A3 sheet
            {Math.ceil(printCards.current.length / PER_SHEET) === 1 ? '' : 's'}. If the print dialog did not open by
            itself, open it here and choose "Save as PDF".
          </span>
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-lg bg-emerald-500 text-white px-3 py-1.5 text-xs font-semibold cursor-pointer"
          >
            Open print dialog
          </button>
          <button
            type="button"
            onClick={() => {
              setPrinting(false)
              setReady(false)
              if (titleBefore.current) document.title = titleBefore.current
            }}
            className="rounded-lg border border-current/25 px-3 py-1.5 text-xs cursor-pointer"
          >
            Close
          </button>
        </div>
      )}

      {person && (
        <div className="flex flex-wrap items-start gap-6">
          <div className="rounded-2xl border border-current/15 p-3">
            <ParticipantIdCard values={valuesFor(person)} photo={photos[person.id] ?? null} widthMm={112} />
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
        The export is an A3 sheet of cards, {PER_SHEET} students a sheet ({sheets} sheet{sheets === 1 ? '' : 's'} for
        this scope). Choose "Save as PDF" in the print dialog to keep it at full size.
      </p>

      {printing &&
        createPortal(
          <div className="idcard-print-portal">
            <IdCardPrintSheet cards={printCards.current.slice(0, mountedCards)} perPage={PER_SHEET} />
          </div>,
          document.body,
        )}
    </div>
  )
}
