// Event times from the official CDIC circular (Thanafus Pre Finale), the "സമയം"
// column of the event chart on its pages 4-7, matched to our 28 events by number.
//
// An individual item runs per contestant, so the number is what one contestant
// takes: the chart's base time plus its extra minute (rounded up where the chart
// gives a half minute). A group or general item runs once for the whole team, so
// its number is the item's own length and never scales with the contestants.

export interface CircularEventTime {
  /** Minutes one contestant takes. */
  perContestant?: number
  /** Minutes the item takes as a whole, for a group or general item. */
  fixed?: number
}

export const CIRCULAR_EVENT_TIMES: Record<number, CircularEventTime> = {
  // Junior
  1: { perContestant: 4 }, // Qiraath: 2:30 + 1
  2: { perContestant: 10 }, // Hifz 4 Juz: no time in the chart, kept as it was
  3: { perContestant: 10 }, // Hifz 10 Juz: no time in the chart, kept as it was
  4: { perContestant: 4 }, // Vaank / Adhan: 4
  5: { perContestant: 5 }, // Arabic Song: 4 + 1
  6: { perContestant: 5 }, // Madhunnubi Song: 4 + 1
  7: { perContestant: 5 }, // Mappilappattu: 4 + 1
  8: { perContestant: 5 }, // Prasangam: 4 + 1
  9: { perContestant: 4 }, // Kathakathanam: 3 + 1
  10: { perContestant: 30 }, // Pencil Drawing: 30
  11: { perContestant: 10 }, // Handwriting Malayalam: 10
  // Senior
  12: { perContestant: 4 }, // Qiraath: 2:30 + 1
  13: { perContestant: 10 }, // Hifz 15 Juz: no time in the chart, kept as it was
  14: { perContestant: 10 }, // Hifz 30 Juz: no time in the chart, kept as it was
  15: { perContestant: 4 }, // Vaank / Adhan: 4
  16: { perContestant: 5 }, // Arabic Song: 4 + 1
  17: { perContestant: 5 }, // Madhunnubi Song: 4 + 1
  18: { perContestant: 5 }, // Mappilappattu: 4 + 1
  19: { perContestant: 5 }, // Prasangam: 4 + 1
  20: { perContestant: 10 }, // Thalashe Kalimath: 10
  21: { perContestant: 10 }, // Handwriting English: 10
  // General
  22: { fixed: 5 }, // Sanghaganam: 4 + 1
  23: { fixed: 11 }, // Kathaprasangam: 9 + 2
  24: { fixed: 10 }, // Burda Alapanam: 8 + 2
  25: { fixed: 45 }, // Quran Talent / Quiz: not more than 45
  26: { fixed: 7 }, // Quran Vismaya Virunnu: 5 + 2
  // 27 Muqaraa: the chart gives no time, so nothing is forced on it.
  28: { fixed: 15 }, // Rasmul Quran: 15
}

/** "ev-12" or "TF-12" -> 12. */
export const eventNumberOf = (eventId?: string): number =>
  Number(String(eventId ?? '').replace(/\D/g, '')) || 0

export interface EventTimePatch {
  minutesPerContestant?: number
  fixedMinutes?: number
}

/** What a program built from this event should carry, or null when the chart is silent. */
export const circularTimePatch = (eventId?: string): EventTimePatch | null => {
  const time = CIRCULAR_EVENT_TIMES[eventNumberOf(eventId)]
  if (!time) return null
  return { minutesPerContestant: time.perContestant, fixedMinutes: time.fixed }
}
