import React, { useEffect, useRef, useState } from 'react'
import { downloadPoster, paintPoster, type PosterEntry } from '@/festival/poster'

/**
 * One poster, drawn on a canvas so the screen and the saved PNG are the same picture.
 * Used by the public results page and by the admin preview, so it carries its own
 * styling rather than borrowing either page's stylesheet.
 */
const INK = '#231F20'
const GOLD = '#F5A21F'

export const PosterThumb: React.FC<{ entry: PosterEntry; label?: string }> = ({ entry, label }) => {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [state, setState] = useState<'painting' | 'ready' | 'saving' | 'saved' | 'failed'>('painting')
  const stamp = JSON.stringify(entry)

  useEffect(() => {
    let live = true
    const node = canvas.current
    if (!node) return
    setState('painting')
    void paintPoster(node, entry).then(() => {
      if (live) setState('ready')
    })
    return () => {
      live = false
    }
    // Compared by value: a parent re-render with the same winner must not repaint.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stamp])

  const save = async () => {
    setState('saving')
    const done = await downloadPoster(entry)
    setState(done ? 'saved' : 'failed')
    if (done) setTimeout(() => setState('ready'), 2600)
  }

  const busy = state === 'painting' || state === 'saving'

  return (
    <figure style={{ margin: 0, display: 'grid', gap: 10, alignContent: 'start' }}>
      <canvas
        ref={canvas}
        aria-label={`${entry.name}, ${entry.program}, place ${entry.place}`}
        style={{
          width: '100%',
          height: 'auto',
          display: 'block',
          borderRadius: 18,
          border: `2px solid ${INK}`,
          boxShadow: `0 4px 0 ${INK}`,
          background: '#0B0D18',
        }}
      />
      {label ? (
        <figcaption style={{ fontSize: 11, fontWeight: 700, letterSpacing: '.12em', textTransform: 'uppercase', opacity: 0.65 }}>
          {label}
        </figcaption>
      ) : null}
      <button
        type="button"
        onClick={() => void save()}
        disabled={busy}
        style={{
          width: '100%',
          border: `1.65px solid ${INK}`,
          borderRadius: 99,
          background: GOLD,
          color: INK,
          font: '800 14px/1 Manrope, Nunito, Arial, sans-serif',
          padding: '12px 16px',
          boxShadow: `0 3px 0 ${INK}`,
          cursor: busy ? 'progress' : 'pointer',
          opacity: busy ? 0.6 : 1,
        }}
      >
        {state === 'saving'
          ? 'Preparing…'
          : state === 'saved'
            ? 'Saved ✓'
            : state === 'failed'
              ? 'Try again'
              : 'Download poster'}
      </button>
    </figure>
  )
}
