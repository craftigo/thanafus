/**
 * A college's entry quota.
 *
 * One entry per event is the rule - the app already refuses a second entry from the same
 * college in the same item - so the number of events on the board is the quota. It comes
 * from the event list itself, never from a stored number, so it follows an event being
 * added or removed and cannot drift from the programs actually offered. The college record
 * is accepted so the call sites read plainly, and is deliberately not consulted: nothing
 * stored anywhere can change this number.
 */
export const entryQuotaOf = (
  _college: { entryLimit?: number } | undefined,
  eventCount: number,
): number => {
  const count = Number(eventCount)
  return Number.isFinite(count) && count > 0 ? Math.floor(count) : 0
}
