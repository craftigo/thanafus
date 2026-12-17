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
