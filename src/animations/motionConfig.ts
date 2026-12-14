import { temporaryThemeTokens } from '@/themes/tokens'

export const motionConfig = {
  durations: temporaryThemeTokens.animation.durations,
  easings: temporaryThemeTokens.animation.easings,
  viewportOnce: { once: true, amount: 0.2 as const },
  stagger: {
    fast: 0.035,
    normal: 0.07,
    slow: 0.12,
  },
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}
