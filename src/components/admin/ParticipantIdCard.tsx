import React from 'react'
import type { College, EventItem, Participant, Registration } from '@/types'

/**
 * The printed ID card, built from the official design.
 *
 * The front and the back are the design files themselves (public/idcard/card-front.png
 * and card-back.png, cropped from the artwork at 888 x 1196). The front carries no
 * variable data, so it is the picture alone. The back carries the five fields, so its
 * values are laid over the printed labels at the positions measured from the artwork.
 */

const FRONT_SRC = '/idcard/card-front.png'
const BACK_SRC = '/idcard/card-back.png'

/** Where the printed labels sit on the back artwork, as a share of the card. */
const LAYOUT = {
  photo: { left: 31.53, top: 30.27, width: 25.9, height: 18.48 },
  labelLeft: 5.5,
  labelWidth: 30,
  colonLeft: 36.2,
  valueLeft: 39.6,
  valueWidth: 55,
  rows: [57.9, 64.5, 70.8, 77.8, 84.2],
}

export interface IdCardValues {
  /** Participant — the student's name. */
  name: string
  /** Category — Junior or Senior. Blank when the record does not say. */
  category: string
  /** Chest Number — the code letter the college assigned, e.g. HFZ001. */
  codeLetter: string
  /** College — the short name, not the full name. */
  college: string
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
    items: entered.join(', '),
    missing: [],
  }
  if (!values.name) values.missing.push('Participant')
  if (!values.category) values.missing.push('Category')
  if (!values.codeLetter) values.missing.push('Chest Number')
  if (!values.college) values.missing.push('College')
  if (!values.items) values.missing.push('Item')
  return values
}

interface CardProps {
  side: 'front' | 'back'
  values: IdCardValues
  photo?: string | null
  /** Card width in millimetres. Height follows the artwork's ratio. */
  widthMm?: number
}

export const ParticipantIdCard: React.FC<CardProps> = ({ side, values, photo, widthMm = 62 }) => {
  const heightMm = widthMm * (1196 / 888)
  const rows = [values.name, values.category, values.codeLetter, values.college, values.items]
  const labels = ['Participant', 'Category', 'Chest Number', 'College', 'Item']
  return (
    <div
      className={`idcard idcard-${side}`}
      style={{ width: `${widthMm}mm`, height: `${heightMm}mm` }}
    >
      <img className="idcard-art" src={side === 'front' ? FRONT_SRC : BACK_SRC} alt="" aria-hidden="true" />
      {side === 'back' && (
        <>
          <div
            className="idcard-photo"
            style={{
              left: `${LAYOUT.photo.left}%`,
              top: `${LAYOUT.photo.top}%`,
              width: `${LAYOUT.photo.width}%`,
              height: `${LAYOUT.photo.height}%`,
            }}
          >
            {photo ? (
              <img src={photo} alt="" />
            ) : (
              <span className="idcard-nophoto">NO PHOTO</span>
            )}
          </div>
          {labels.map((label, i) => (
            <React.Fragment key={`label-${i}`}>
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
          {rows.map((value, i) => (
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
          ))}
        </>
      )}
    </div>
  )
}

interface SheetProps {
  cards: { values: IdCardValues; photo?: string | null }[]
  /** How many students go on one A4 page, front and back side by side. */
  perPage?: number
}

/** A4 sheets of cards, one student per pair: front on the left, back on the right. */
export const IdCardPrintSheet: React.FC<SheetProps> = ({ cards, perPage = 6 }) => {
  const pages: (typeof cards)[] = []
  for (let i = 0; i < cards.length; i += perPage) pages.push(cards.slice(i, i + perPage))
  return (
    <div className="idcard-sheets">
      {pages.map((page, index) => (
        <div className="idcard-sheet" key={index}>
          {page.map((card, i) => (
            <div className="idcard-pair" key={i}>
              <ParticipantIdCard side="front" values={card.values} photo={card.photo} />
              <ParticipantIdCard side="back" values={card.values} photo={card.photo} />
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}
