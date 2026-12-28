/**
 * Gateways are the competition zones of THANAFUS: results, points and ranks are
 * awarded inside a gateway, and each gateway crowns its own champion. A college
 * belongs to one gateway, stored on `College.district` (e.g. "Gateway 1 · Azhiyur").
 */
export const GATEWAYS = ['Gateway 1 · Azhiyur', 'Gateway 2 · Athinhal', 'Gateway 3 · Alakkode'] as const

export const DEFAULT_GATEWAY = GATEWAYS[0]

/** Order of a gateway in the official list; unknown gateways sort last. */
export const gatewayOrder = (gateway: string): number => {
  const idx = (GATEWAYS as readonly string[]).indexOf(gateway)
  return idx === -1 ? GATEWAYS.length : idx
}

/** "Gateway 1 · Azhiyur" -> "Gateway 1" */
export const gatewayShort = (gateway: string): string => (gateway.split('·')[0] || gateway).trim()

/** The gateway a college competes in. */
export const collegeGateway = (college: { district?: string }): string => college.district || DEFAULT_GATEWAY

/**
 * The registration window of one gateway.
 *
 * The admin opens and closes each gateway's registration on its own, because the three
 * fest days are three separate days: Gateway 1's entries close when Gateway 1 runs, while
 * Gateways 2 and 3 are still collecting. `registrationOpen` stays underneath as the whole
 * fest's switch - a gateway is only open when it is open and the fest is - and a gateway
 * the admin never touched counts as open, which is what a fresh fest is.
 */
export const gatewayRegistrationOpen = (
  state: { registrationOpen: boolean; registrationGateways?: Record<string, boolean> },
  gateway: string,
): boolean => state.registrationOpen && (state.registrationGateways?.[gateway] ?? true)

/** "Registration is closed for Gateway 1" - the one sentence a leader reads. */
export const gatewayClosedNotice = (gateway: string): string =>
  `Registration is closed for ${gatewayShort(gateway)}.`

/**
 * The gateway an entry (registration) or score belongs to: its own gateway when
 * set, otherwise the gateway of its college.
 */
export const entryGateway = (
  entry: { gateway?: string; collegeId: string },
  colleges: Array<{ id: string; district?: string }>
): string => entry.gateway || collegeGateway(colleges.find((c) => c.id === entry.collegeId) ?? {})

/**
 * Rank colleges inside their own gateway from their current points. Used when a
 * saved browser state is loaded, so a college never keeps an overall rank from
 * before the gateway-scoped ranking existed.
 */
export const rankCollegesInGateways = <
  T extends { district?: string; totalPoints: number; rank: number },
>(
  colleges: T[],
): T[] => {
  const nextRank = new Map<string, number>()
  return [...colleges]
    .sort((a, b) => b.totalPoints - a.totalPoints)
    .map((college) => {
      const gateway = collegeGateway(college)
      const rank = (nextRank.get(gateway) ?? 0) + 1
      nextRank.set(gateway, rank)
      return { ...college, rank }
    })
}
