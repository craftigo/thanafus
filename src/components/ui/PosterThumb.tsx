import React, { useState } from 'react'
import { Download } from 'lucide-react'
import { type PosterEntry, type PosterPlace } from '@/festival/poster'
import { downloadWinnerPoster } from '@/utils/winnerPoster'

/**
 * Compact winner box on the public results page and admin preview, matching the
 * home page's cream / ink / gold palette, while downloading the official 1st/2nd/3rd
 * Winner Poster template.
 */
const INK = '#231F20'
const GOLD = '#F5A21F'

const PLACE_STYLE: Record<PosterPlace, { label: string; bg: string }> = {
  1: { label: '1st Place', bg: '#F5A21F' },
  2: { label: '2nd Place', bg: '#DCEEFF' },
  3: { label: '3rd Place', bg: '#FFE1D6' },
}

const initialsOf = (name: string): string =>
  name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('') || '?'

export const PosterThumb: React.FC<{
  entry: PosterEntry
  label?: string
  participantId?: string
}> = ({ entry, label, participantId }) => {
  const [state, setState] = useState<'ready' | 'saving' | 'saved' | 'failed'>('ready')

  const save = async () => {
    setState('saving')
    try {
      await downloadWinnerPoster({
        place: entry.place,
        studentName: entry.name,
        programName: entry.program,
        collegeName: entry.college,
        participantId,
        photoUrl: entry.photoUrl,
      })
      setState('saved')
      setTimeout(() => setState('ready'), 2600)
    } catch {
      setState('failed')
    }
  }

  const busy = state === 'saving'
  const badge = PLACE_STYLE[entry.place]

  return (
    <figure
      style={{
        margin: 0,
        display: 'grid',
        gap: 10,
        alignContent: 'space-between',
        padding: 12,
        borderRadius: 16,
        border: `2px solid ${INK}`,
        boxShadow: `0 4px 0 ${INK}`,
        background: '#FFFFFF',
        color: INK,
      }}
    >
      <div style={{ display: 'grid', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              padding: '4px 10px',
              borderRadius: 99,
              border: `1.5px solid ${INK}`,
              background: badge.bg,
              color: INK,
              font: '800 11px/1 Manrope, Nunito, Arial, sans-serif',
              letterSpacing: '.04em',
              textTransform: 'uppercase',
            }}
          >
            {badge.label}
          </span>
          {entry.chest ? (
            <span
              style={{
                font: '700 11px/1 Manrope, Nunito, Arial, sans-serif',
                opacity: 0.7,
                letterSpacing: '.04em',
              }}
            >
              {entry.chest}
            </span>
          ) : null}
        </div>

        {entry.members && entry.members.length > 1 ? (
          /* A General entry with several students: the college on the line the team name
             used to sit on, then every name, then every photo. */
          <div style={{ display: 'grid', gap: 8, minWidth: 0 }}>
            <div
              style={{
                font: '800 15px/1.25 Manrope, Nunito, Arial, sans-serif',
                color: INK,
                overflowWrap: 'anywhere',
              }}
              title={entry.college}
            >
              {entry.college}
            </div>
            <ul
              style={{
                margin: 0,
                padding: 0,
                listStyle: 'none',
                display: 'grid',
                gap: 2,
                font: '600 12px/1.35 Manrope, Nunito, Arial, sans-serif',
                color: INK,
                opacity: 0.85,
              }}
            >
              {entry.members.map((person, index) => (
                <li key={`${person.name}-${index}`} style={{ overflowWrap: 'anywhere' }}>
                  {person.name}
                </li>
              ))}
            </ul>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {entry.members.map((person, index) =>
                person.photoUrl ? (
                  <img
                    key={`photo-${person.name}-${index}`}
                    src={person.photoUrl}
                    alt={person.name}
                    title={person.name}
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 10,
                      objectFit: 'cover',
                      border: `1.75px solid ${INK}`,
                      background: '#FAF6EE',
                      flexShrink: 0,
                    }}
                  />
                ) : (
                  <div
                    key={`initials-${person.name}-${index}`}
                    aria-hidden="true"
                    title={person.name}
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 10,
                      border: `1.75px solid ${INK}`,
                      background: '#FAF6EE',
                      display: 'grid',
                      placeItems: 'center',
                      font: '800 12px/1 Manrope, Nunito, Arial, sans-serif',
                      color: INK,
                      flexShrink: 0,
                    }}
                  >
                    {initialsOf(person.name)}
                  </div>
                ),
              )}
            </div>
          </div>
        ) : (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          {entry.photoUrl ? (
            <img
              src={entry.photoUrl}
              alt={entry.name}
              style={{
                width: 48,
                height: 48,
                borderRadius: 12,
                objectFit: 'cover',
                border: `1.75px solid ${INK}`,
                flexShrink: 0,
                background: '#FAF6EE',
              }}
            />
          ) : (
            <div
              aria-hidden="true"
              style={{
                width: 48,
                height: 48,
                borderRadius: 12,
                border: `1.75px solid ${INK}`,
                background: '#FAF6EE',
                display: 'grid',
                placeItems: 'center',
                font: '800 14px/1 Manrope, Nunito, Arial, sans-serif',
                color: INK,
                flexShrink: 0,
              }}
            >
              {initialsOf(entry.name)}
            </div>
          )}

          <div style={{ minWidth: 0, display: 'grid', gap: 2 }}>
            <div
              style={{
                font: '800 14px/1.25 Manrope, Nunito, Arial, sans-serif',
                color: INK,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
              title={entry.name}
            >
              {entry.name}
            </div>
            <div
              style={{
                font: '600 12px/1.25 Manrope, Nunito, Arial, sans-serif',
                color: INK,
                opacity: 0.72,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
              title={entry.college}
            >
              {entry.college}
            </div>
          </div>
        </div>
        )}
      </div>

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
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
          border: `1.65px solid ${INK}`,
          borderRadius: 99,
          background: GOLD,
          color: INK,
          font: '800 12px/1 Manrope, Nunito, Arial, sans-serif',
          padding: '9px 12px',
          boxShadow: `0 2.5px 0 ${INK}`,
          cursor: busy ? 'progress' : 'pointer',
          opacity: busy ? 0.6 : 1,
        }}
      >
        <Download size={13} strokeWidth={2.5} />
        <span>
          {state === 'saving'
            ? 'Preparing…'
            : state === 'saved'
              ? 'Saved ✓'
              : state === 'failed'
                ? 'Try again'
                : 'Download poster'}
        </span>
      </button>
    </figure>
  )
}
