import type { EventItem, EventSection } from '@/types'

const isSection = (value: string): value is EventSection => value === 'dawa' || value === 'hifz'

/**
 * The fest runs two sectors: Dawa items and Hifz items. An item that already
 * carries one of those categories, or a section of its own, keeps it; anything
 * else falls to Hifz when it is a Hifz item by title, the same rule the
 * registration limits already use, and to Dawa otherwise.
 */
export const eventSection = (
  event: Pick<EventItem, 'title' | 'section' | 'category'>,
): EventSection => {
  if (event.section) return event.section
  if (isSection(event.category)) return event.category
  return /\bhifz\b/i.test(event.title) ? 'hifz' : 'dawa'
}

/**
 * Bring a saved item in line with the two sectors: the old music/literature style
 * categories become the sector the item belongs to.
 */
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
