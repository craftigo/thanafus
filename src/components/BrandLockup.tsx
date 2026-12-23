import React from 'react'

/**
 * The fest's two official logos, taken from the Thanafus 7.0 brand guideline.
 *
 * Guideline rules kept here:
 *  - wordmark first when both are shown together (left or top)
 *  - at least 1/4 of the logo height stays empty on all sides (the white panel padding and the
 *    gap between the two logos are computed from the rendered heights, not guessed)
 *  - minimum widths: wordmark 160px, theme logo 240px
 *  - never stretched, tilted, recoloured, shadowed or stroked: the images are plain <img>s at
 *    their own aspect ratio, on a white panel (never straight on the dark/busy background).
 */
const WORDMARK_ASPECT = 900 / 462 // public/brand/fest-wordmark.png
const THEME_ASPECT = 1000 / 428 // public/brand/theme-logo.png

interface BrandLockupProps {
  /** 'pair' shows both logos side by side, wordmark first. 'stack' puts the wordmark above the theme logo. 'wordmark' shows the fest wordmark alone. */
  variant?: 'pair' | 'stack' | 'wordmark'
  /** Rendered width in px. Keep at or above the guideline minimums (160 / 240). */
  wordmarkWidth?: number
  themeWidth?: number
  className?: string
}

export const BrandLockup: React.FC<BrandLockupProps> = ({
  variant = 'pair',
  wordmarkWidth = 160,
  themeWidth = 240,
  className = '',
}) => {
  const wordmarkHeight = wordmarkWidth / WORDMARK_ASPECT
  const themeHeight = themeWidth / THEME_ASPECT
  const pad = Math.ceil(Math.max(wordmarkHeight, themeHeight) / 4)
  const gap = Math.ceil((wordmarkHeight + themeHeight) / 4)
  const stacked = variant === 'stack'

  return (
    <div
      className={`inline-flex rounded-xl bg-white ring-1 ring-[#231F20]/[0.07] ${
        stacked ? 'flex-col items-start' : 'items-center'
      } ${className}`}
      style={{ padding: pad, gap: variant === 'wordmark' ? 0 : gap }}
    >
      <img
        src="/brand/fest-wordmark.png"
        alt="Thanafus 7.0"
        draggable={false}
        className="block shrink-0 select-none"
        style={{ width: wordmarkWidth, height: 'auto' }}
      />
      {variant !== 'wordmark' && (
        <img
          src="/brand/theme-logo.png"
          alt="Unlimited Data, 1G Support"
          draggable={false}
          className="block shrink-0 select-none"
          style={{ width: themeWidth, height: 'auto' }}
        />
      )}
    </div>
  )
}
