// The stage each item runs on, from the printed circular: its chart lists the
// items stage by stage, four stages to a day, and the Gateway 02 sheet is the one
// that came in.
//
// The print is last year's list, so a line is matched to this year's event by the
// item it names, not by its number: "Madhurabani Ganam" is Madhunnubi Song,
// "Arabi Ganam" is Arabic Song, "Prasangam" is Malayalam Speech, "Vaakk" is
// Vaank / Adhan, "Byurda" is Burda Alapanam, "Thalasha Kalimaath" is Thalashe
// Kalimath, "Mukharaa" is Muqaraa. Lines with no event this year (Biraathat,
// Memory Test) are not here; five items on this year's list had no line at all,
// and their stage is the one he gave when he was asked for it.
//
// A stage here is a default only. Every program carries its own Stage dropdown in
// the Schedule Manager, and what he sets there is what the day uses.

import { eventNumberOf } from './circularEventTimes'

export type StageNumber = 1 | 2 | 3 | 4

/** Event number (TF-06 -> 6) to the stage that item runs on. */
export const STAGE_BY_EVENT_NUMBER: Record<number, StageNumber> = {
  // Stage 1
  6: 1, // Madhunnubi Song (Junior) - Madhurabani Ganam
  17: 1, // Madhunnubi Song (Senior) - Madhurabani Ganam
  22: 1, // Sanghaganam
  26: 1, // Quran Vismaya Virunnu
  23: 1, // Kathaprasangam
  24: 1, // Burda Alapanam - Byurda
  // Stage 2
  5: 2, // Arabic Song (Junior) - Arabi Ganam
  16: 2, // Arabic Song (Senior) - Arabi Ganam
  8: 2, // Malayalam Speech (Junior) - Prasangam
  19: 2, // Malayalam Speech (Senior) - Prasangam
  7: 2, // Mappilappattu (Junior)
  18: 2, // Mappilappattu (Senior)
  9: 2, // Kathakathanam (Junior)
  1: 2, // Qiraath (Junior) - no line on the circular
  12: 2, // Qiraath (Senior) - no line on the circular
  // Stage 3
  14: 3, // Hifz 30 Juz (Senior)
  13: 3, // Hifz 15 Juz (Senior)
  3: 3, // Hifz 10 Juz (Junior)
  2: 3, // Hifz 4 Juz (Junior)
  15: 3, // Vaank / Adhan (Senior) - Vaakk
  4: 3, // Vaank / Adhan (Junior) - Vaakk
  28: 3, // Rasmul Quran - no line on the circular
  // Stage 4
  10: 4, // Pencil Drawing (Junior)
  25: 4, // Quran Talent / Quiz
  20: 4, // Thalashe Kalimath - Thalasha Kalimaath
  27: 4, // Muqaraa - Mukharaa
  11: 4, // Handwriting Malayalam (Junior) - no line on the circular
  21: 4, // Handwriting English (Senior) - no line on the circular
}

/** The stage an event runs on, or null for a program that is not an event. */
export const stageNumberForEvent = (eventId?: string): StageNumber | null => {
  const number = eventNumberOf(eventId)
  if (!number) return null
  return STAGE_BY_EVENT_NUMBER[number] ?? null
}
