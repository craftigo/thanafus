/** The festival's standard entry quota for a college. */
export const DEFAULT_ENTRY_LIMIT = 45

/**
 * A college's entry quota, with the standard number standing in when the record has
 * none. The public view of the board (what a signed-out browser reads) carries no
 * quota, and a quota is never printed as "undefined".
 */
export const entryQuotaOf = (college: { entryLimit?: number } | undefined): number => {
  const limit = Number(college?.entryLimit)
  return limit > 0 ? limit : DEFAULT_ENTRY_LIMIT
}
