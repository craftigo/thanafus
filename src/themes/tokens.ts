/**
 * THANAFUS Temporary Design Token System — Phase 01 Demo
 * Theme Concept: Kinetic Festival Poster (Bold Neo-Brutalist)
 *
 * NOTE: Centralized theme tokens. Swapping this file + CSS variables
 * restyles the platform without touching business logic.
 */

export const temporaryThemeTokens = {
  meta: {
    name: 'Kinetic Festival Poster (Neo-Brutalist Demo)',
    phase: 'Phase 01 — Interactive Demo',
    isFinalIdentity: false,
  },
  colors: {
    primaryBg: '#0D0D0D',
    secondaryBg: '#181818',
    primaryAccent: '#D9FF3F', // Acid Chartreuse
    lightBg: '#F5F2EA', // Poster Paper Cream
    artisticAccent: '#FF4D2E', // Vermilion
    cobaltAccent: '#2E4DFF', // Electric Cobalt
    darkText: '#0D0D0D',
    lightText: '#F5F2EA',
    mutedText: '#8E8E86',
    surfaceDark: '#161616',
    surfaceElevatedDark: '#202020',
    surfaceLight: '#FFFFFF',
    borderDark: '#2E2E2B',
    borderLight: '#0D0D0D',
    status: {
      success: '#16A34A',
      warning: '#D9FF3F',
      danger: '#FF4D2E',
      info: '#2E4DFF',
    },
  },
  typography: {
    display: "'Space Grotesk', 'Manrope', sans-serif",
    heading: "'Space Grotesk', sans-serif",
    editorial: "'Cormorant Garamond', Georgia, serif",
    body: "'Manrope', sans-serif",
    malayalam: "'Noto Sans Malayalam', 'Manrope', sans-serif",
    fluidSizes: {
      hero: 'clamp(3.5rem, 12vw, 11.5rem)',
      h1: 'clamp(2.25rem, 5.5vw, 5.5rem)',
      h2: 'clamp(1.75rem, 3.8vw, 3.5rem)',
      h3: 'clamp(1.25rem, 2.2vw, 2rem)',
      bodyLg: 'clamp(1.05rem, 1.3vw, 1.25rem)',
    },
  },
  spacing: {
    sectionY: 'clamp(4rem, 9vw, 8.5rem)',
    containerMax: '1440px',
    gutter: 'clamp(1rem, 3vw, 2.5rem)',
  },
  radius: {
    none: '0px',
    sm: '0.25rem',
    md: '0.5rem',
    lg: '0.75rem',
    xl: '1rem',
    pill: '9999px',
  },
  shadows: {
    posterDark: '5px 5px 0px #D9FF3F',
    posterLight: '5px 5px 0px #0D0D0D',
    posterVermilion: '5px 5px 0px #FF4D2E',
  },
  blur: {
    glassSm: '8px',
    glassMd: '14px',
    glassLg: '22px',
  },
  glassOpacity: {
    dark: 0.88,
    light: 0.92,
  },
  animation: {
    durations: {
      fast: 0.2,
      normal: 0.4,
      slow: 0.8,
      cinematic: 1.15,
    },
    easings: {
      editorial: [0.22, 1, 0.36, 1] as const,
      smooth: [0.4, 0, 0.2, 1] as const,
      gsapEditorial: 'power3.out',
      gsapExpo: 'expo.out',
    },
  },
  patterns: {
    grainOpacity: 0.03,
    gridLineDark: 'rgba(245, 242, 234, 0.06)',
    gridLineLight: 'rgba(13, 13, 13, 0.07)',
  },
} as const

export type ThemeTokens = typeof temporaryThemeTokens
