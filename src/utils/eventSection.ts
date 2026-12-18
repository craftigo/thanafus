import type { EventItem, EventSection } from '@/types'

/** Bumped when the stored items have to be re-filed into the sectors. */
export const EVENT_SECTION_VERSION = 2

const isSection = (value: string): value is EventSection => value === 'dawa' || value === 'hifz'

/**
 * The fest runs two sectors: Dawa and Hifz. An item that already carries one of
 * them keeps it; anything else is a Hifz item, which is what every item in the
 * list is today. The tabs only split the list, so moving one across is a single
 * edit and never a re-guess.
 */
export const eventSection = (
  event: Pick<EventItem, 'section' | 'category'>,
): EventSection => {
  if (event.section) return event.section
  if (isSection(event.category)) return event.category
  return 'hifz'
}

/** Bring a saved item in line with the two sectors. */
export const withEventSection = (event: EventItem): EventItem => {
  const section = eventSection(event)
  if (event.category === section && event.section === section) return event
  return { ...event, category: section, section }
}

export const withEventSections = (events: EventItem[]): EventItem[] => events.map(withEventSection)

export const SECTION_LABELS: Record<EventSection, string> = {
  dawa: 'Dawa',
  hifz: 'Hifz',
}

export const SECTIONS: EventSection[] = ['dawa', 'hifz']
