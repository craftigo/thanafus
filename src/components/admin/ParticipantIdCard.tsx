import React from 'react'
import type { College, EventItem, Participant, Registration } from '@/types'

/**
 * The printed ID card.
 *
 * The card is one sheet: the front fills the left half and the back the right half of
 * the artwork, exactly as the design was sent. The sheet is drawn once, with one border
 * around the outside, and the five back fields are laid over their printed rows at the
 * positions measured from the artwork.
 *
 * The labels are real text rather than part of the image, so a print can never keep the
 * values and lose the labels.
 */

const SHEET_SRC = '/idcard/card-sheet-print.jpg'

/** Positions as a share of the whole sheet (2048 x 1196 artwork). */
const LAYOUT = {
  photo: { left: 70.31, top: 30.27, width: 11.23, height: 18.39 },
  labelLeft: 56.5,
  labelWidth: 14.8,
  colonLeft: 72.9,
  valueLeft: 74.0,
  valueWidth: 24.4,
  rows: [57.5, 64.0, 70.6, 76.6, 87.0],
}

const LABELS = ['Participant', 'Category', 'Chest Number', 'College', 'Item']

export interface IdCardValues {
  /** Participant — the student's name. */
  name: string
  /** Category — Junior or Senior. Blank when the record does not say. */
  category: string
  /** Chest Number — the code letter the college assigned, e.g. HFZ001. */
  codeLetter: string
  /** College — the short name, with the full name beside it. */
  college: string
  /** The college's full name, printed after the short one. */
  collegeFull: string
  /** Item — every item the student is entered in, on one line. */
  items: string
  /** True when any of the five fields had nothing to print. */
  missing: string[]
}

const JUNIOR_CATEGORIES = new Set(['kids', 'sub_junior', 'junior'])

function categoryWord(value: string | undefined): string {
  if (!value) return ''
  if (JUNIOR_CATEGORIES.has(value)) return 'Junior'
  if (value === 'senior') return 'Senior'
  return ''
}

/**
 * Category for one student. The student's own age category is used first. When the
 * record has none (or only the open "general" one), the items they are entered in
 * decide it: every item junior means Junior, any senior item means Senior. When
 * neither says, the field stays blank and is reported in `missing` rather than
 * guessed.
 */
function resolveCategory(participant: Participant, events: EventItem[]): string {
  const own = categoryWord(participant.ageCategory)
  if (own) return own
  const words = new Set<string>()
  for (const event of events) {
    for (const age of event.ageCategories ?? []) {
      const word = categoryWord(age)
      if (word) words.add(word)
    }
  }
  if (words.size === 1) return [...words][0]
  if (words.has('Senior')) return 'Senior'
  return ''
}

/** Every item the student is entered in, in roster order, as one line. */
export function itemsFor(participantId: string, registrations: Registration[], events: EventItem[]): string[] {
  const byId = new Map(events.map((e) => [e.id, e]))
  const titles: string[] = []
  for (const reg of registrations) {
    const onEntry =
      reg.participantIds?.includes(participantId) ||
      reg.participants?.some((p) => p.id === participantId)
    if (!onEntry) continue
    const title = byId.get(reg.eventId)?.title
    if (title && !titles.includes(title)) titles.push(title)
  }
  return titles
}

/** The code letter that names this student, not the entry captain's. */
function codeLetterFor(participant: Participant, registrations: Registration[]): string {
  if (participant.codeLetter) return participant.codeLetter
  for (const reg of registrations) {
    const onEntry =
      reg.participantIds?.includes(participant.id) ||
      reg.participants?.some((p) => p.id === participant.id)
    if (onEntry && reg.codeLetter) return reg.codeLetter
  }
  return ''
}

export function buildIdCardValues(
  participant: Participant,
  college: College | undefined,
  registrations: Registration[],
  events: EventItem[],
): IdCardValues {
  const entered = itemsFor(participant.id, registrations, events)
  const studentEvents = events.filter((e) => entered.includes(e.title))
  const category = resolveCategory(participant, studentEvents)
  const codeLetter = codeLetterFor(participant, registrations)
  const values: IdCardValues = {
    name: participant.fullName ?? '',
    category,
    codeLetter,
    college: college?.shortName ?? '',
    collegeFull: college?.name ?? '',
    items: entered.join(', '),
    missing: [],
  }
  if (!values.name) values.missing.push('Participant')
  if (!values.category) values.missing.push('Category')
  if (!values.codeLetter) values.missing.push('Chest Number')
  if (!values.college && !values.collegeFull) values.missing.push('College')
  if (!values.items) values.missing.push('Item')
  return values
}

interface CardProps {
  values: IdCardValues
  photo?: string | null
  /** Card width in millimetres. Height follows the artwork's ratio. */
  widthMm?: number
}

/** One card: the whole sheet, front on the left half and back on the right half. */
export const ParticipantIdCard: React.FC<CardProps> = ({ values, photo, widthMm = 120 }) => {
  const heightMm = widthMm * (1196 / 2048)
  const rows = [values.name, values.category, values.codeLetter, values.college, values.items]
  return (
    <div className="idcard" style={{ width: `${widthMm}mm`, height: `${heightMm}mm` }}>
      <img className="idcard-art" src={SHEET_SRC} alt="" aria-hidden="true" />
      <div
        className="idcard-photo"
        style={{
          left: `${LAYOUT.photo.left}%`,
          top: `${LAYOUT.photo.top}%`,
          width: `${LAYOUT.photo.width}%`,
          height: `${LAYOUT.photo.height}%`,
        }}
      >
        {photo ? <img src={photo} alt="" /> : <span className="idcard-nophoto">NO PHOTO</span>}
      </div>
      {LABELS.map((label, i) => (
        <React.Fragment key={label}>
          <div
            className="idcard-label"
            style={{ left: `${LAYOUT.labelLeft}%`, top: `${LAYOUT.rows[i]}%`, width: `${LAYOUT.labelWidth}%` }}
          >
            {label}
          </div>
          <div className="idcard-colon" style={{ left: `${LAYOUT.colonLeft}%`, top: `${LAYOUT.rows[i]}%` }}>
            :
          </div>
        </React.Fragment>
      ))}
      {rows.map((value, i) => {
        if (i === 3) {
          return (
            <div
              key={i}
              className="idcard-value idcard-value-college"
              style={{
                left: `${LAYOUT.valueLeft}%`,
                top: `${LAYOUT.rows[i]}%`,
                width: `${LAYOUT.valueWidth}%`,
              }}
            >
              {values.college && <span className="idcard-college-short">{values.college}</span>}
              {values.college && values.collegeFull && <span className="idcard-college-dot"> · </span>}
              {values.collegeFull && <span className="idcard-college-full">{values.collegeFull}</span>}
            </div>
          )
        }
        return (
          <div
            key={i}
            className={`idcard-value${i === 4 ? ' idcard-value-item' : ''}${
              value && value.length > 46 ? ' idcard-value-long' : ''
            }${value && value.length > 90 ? ' idcard-value-tiny' : ''}`}
            style={{
              left: `${LAYOUT.valueLeft}%`,
              top: `${LAYOUT.rows[i]}%`,
              width: `${LAYOUT.valueWidth}%`,
            }}
          >
            {value || ''}
          </div>
        )
      })}
    </div>
  )
}

interface SheetProps {
  cards: { values: IdCardValues; photo?: string | null }[]
  perPage?: number
}

/** A3 sheets of cards, one card per student. */
export const IdCardPrintSheet: React.FC<SheetProps> = ({ cards, perPage = 10 }) => {
  const pages: (typeof cards)[] = []
  for (let i = 0; i < cards.length; i += perPage) pages.push(cards.slice(i, i + perPage))
  return (
    <div className="idcard-sheets">
      {pages.map((page, index) => (
        <div className="idcard-sheet" key={index}>
          {page.map((card, i) => (
            <ParticipantIdCard key={i} values={card.values} photo={card.photo} />
          ))}
        </div>
      ))}
    </div>
  )
}
