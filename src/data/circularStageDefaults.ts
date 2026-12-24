// The stage each item runs on, from the printed circular: its chart lists the
// items stage by stage, four stages to a day, and the Gateway 02 sheet is the one
// that came in.
//
// The print is last year's list, so a line is matched to this year's event by the
// item it names, not by its number: "Madhurabani Ganam" is Madhunnubi Song,
// "Arabi Ganam" is Arabic Song, "Prasangam" is Malayalam Speech, "Vaakk" is
// Vaank / Adhan, "Byurda" is Burda Alapanam, "Thalasha Kalimaath" is Thalashe
// Kalimath, "Mukharaa" is Muqaraa. Lines with no event this year (Biraathat,
// Memory Test) are not here; the items this year has that the print does not
// carry his stage, given when he was asked for it.
//
// Three rules of his shape the table: Stage 1 runs the print's list in the print's
// order, Stage 4 is for the off-stage items (drawing, handwriting, calligraphy,
// the written items), and Stages 2 and 3 hold everything else, where the order is
// ours to choose. The two items the print puts on Stage 4 that are run on a stage
// (Quran Talent, Muqaraa) therefore sit on 2 and 3.
//
// A stage here is a default only. Every program carries its own Stage dropdown in
// the Schedule Manager, and what he sets there is what the day uses.

import { eventNumberOf } from './circularEventTimes'

export type StageNumber = 1 | 2 | 3 | 4

/** Event number (TF-06 -> 6) to the stage that item runs on. */
export const STAGE_BY_EVENT_NUMBER: Record<number, StageNumber> = {
  // Stage 1: the print's list, in the print's order
  6: 1, // Madhunnubi Song (Junior) - Madhurabani Ganam
  17: 1, // Madhunnubi Song (Senior) - Madhurabani Ganam
  22: 1, // Sanghaganam
  26: 1, // Quran Vismaya Virunnu
  23: 1, // Kathaprasangam
  24: 1, // Burda Alapanam - Byurda
  // Stage 2: the print's list, then the items with no line of their own
  16: 2, // Arabic Song (Senior) - Arabi Ganam
  5: 2, // Arabic Song (Junior) - Arabi Ganam
  8: 2, // Malayalam Speech (Junior) - Prasangam
  19: 2, // Malayalam Speech (Senior) - Prasangam
  7: 2, // Mappilappattu (Junior)
  18: 2, // Mappilappattu (Senior)
  9: 2, // Kathakathanam (Junior)
  1: 2, // Qiraath (Junior)
  12: 2, // Qiraath (Senior)
  25: 2, // Quran Talent / Quiz, run on a stage
  // Stage 3: the print's list, then the items with no line of their own
  14: 3, // Hifz 30 Juz (Senior)
  13: 3, // Hifz 15 Juz (Senior)
  3: 3, // Hifz 10 Juz (Junior)
  2: 3, // Hifz 4 Juz (Junior)
  15: 3, // Vaank / Adhan (Senior) - Vaakk
  4: 3, // Vaank / Adhan (Junior) - Vaakk
  27: 3, // Muqaraa - Mukharaa, run on a stage
  // Stage 4: the off-stage items
  10: 4, // Pencil Drawing (Junior)
  20: 4, // Thalashe Kalimath (Senior) - Thalasha Kalimaath
  11: 4, // Handwriting Malayalam (Junior)
  21: 4, // Handwriting English (Senior)
  28: 4, // Rasmul Quran (General)
}

/**
 * Where each item sits in its stage's list, 1 first. Stage 1 keeps the print's
 * order exactly; the other stages keep the print's order for the items it lists
 * and take the rest after them.
 */
export const ORDER_IN_STAGE: Record<number, number> = {
  // Stage 1
  6: 1,
  17: 2,
  22: 3,
  26: 4,
  23: 5,
  24: 6,
  // Stage 2
  16: 1,
  5: 2,
  8: 3,
  19: 4,
  7: 5,
  18: 6,
  9: 7,
  1: 8,
  12: 9,
  25: 10,
  // Stage 3
  14: 1,
  13: 2,
  3: 3,
  2: 4,
  15: 5,
  4: 6,
  27: 7,
  // Stage 4
  10: 1,
  20: 2,
  11: 3,
  21: 4,
  28: 5,
}

/** The place an event takes in its stage's list, or null for a program that is not an event. */
export const orderInStageForEvent = (eventId?: string): number | null => {
  const number = eventNumberOf(eventId)
  if (!number) return null
  return ORDER_IN_STAGE[number] ?? null
}

/** The stage an event runs on, or null for a program that is not an event. */
export const stageNumberForEvent = (eventId?: string): StageNumber | null => {
  const number = eventNumberOf(eventId)
  if (!number) return null
  return STAGE_BY_EVENT_NUMBER[number] ?? null
}
