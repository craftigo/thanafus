/**
 * The results poster.
 *
 * One drawing routine paints the poster for the public results page, the admin
 * preview and the download, so what the admin sees is exactly what a student saves.
 *
 * Two pictures live here:
 *   - his artwork (public/posters/winner-1st|2nd|3rd.jpg), drawn by the winner-poster
 *     generator in src/utils/winnerPoster.ts: the student's photo inside the black
 *     rounded frame, the name and the program on their two lines;
 *   - the drawn template below, kept as the fallback for a poster whose artwork cannot
 *     load, so a results page never ends up with a blank card.
 *
 * No component reads a coordinate of its own; everything goes through this file.
 */

import { generateWinnerPosterDataUrl } from '@/utils/winnerPoster'

export type PosterPlace = 1 | 2 | 3

/** Everything one poster prints. The public page and the admin both build this. */
export interface PosterEntry {
  place: PosterPlace
  program: string
  gateway: string
  name: string
  chest: string
  college: string
  /** A data URL or same-origin URL. Empty draws the initials instead. */
  photoUrl?: string
  /** A second line under the name, for a team entry ("10 members"). */
  caption?: string
}

type PosterFont = 'display' | 'body' | 'title'

interface PosterField {
  /** Centre of the text block, in poster pixels. */
  x: number
  y: number
  size: number
  /** The smallest size the text may shrink to before it is cut with an ellipsis. */
  minSize?: number
  maxWidth: number
  maxLines?: number
  color: string
  font: PosterFont
  weight?: number
  uppercase?: boolean
  /** Extra space between letters, in pixels. */
  tracking?: number
  lineHeight?: number
}

export interface PosterTemplate {
  id: string
  width: number
  height: number
  /** His artwork. Drawn first, cover-fit, over the base colour. */
  background: { src: string; tint?: string } | null
  wordmark: { src: string; x: number; y: number; width: number }
  crest: { src: string; x: number; y: number; size: number; alpha: number }
  photo: { x: number; y: number; size: number; ring: number; ringColor: string }
  fields: {
    place: PosterField
    placeLabel: PosterField
    name: PosterField
    chest: PosterField
    college: PosterField
    program: PosterField
    gateway: PosterField
    fest: PosterField
  }
  medal: Record<PosterPlace, { band: string; ink: string; label: string }>
}

const BODY = 'Nunito, "Baloo Chettan 2", Arial, sans-serif'
const DISPLAY = '"Big Shoulders", Nunito, Arial, sans-serif'

export const POSTER_TEMPLATE: PosterTemplate = {
  id: 'thanafus-results-2026',
  width: 1080,
  height: 1350,
  background: null,
  wordmark: { src: '/festival/assets/brand-wordmark.webp', x: 540, y: 104, width: 300 },
  crest: { src: '/thanafus-crest.png', x: 128, y: 1168, size: 250, alpha: 0.09 },
  photo: { x: 540, y: 650, size: 384, ring: 9, ringColor: '#F5A21F' },
  fields: {
    place: { x: 540, y: 306, size: 148, minSize: 96, maxWidth: 760, color: '#F5A21F', font: 'display', weight: 800 },
    placeLabel: { x: 540, y: 396, size: 27, maxWidth: 760, color: '#F5A21F', font: 'body', weight: 800, uppercase: true, tracking: 15 },
    name: { x: 540, y: 908, size: 58, minSize: 34, maxWidth: 880, maxLines: 2, color: '#FFFFFF', font: 'body', weight: 800, uppercase: true, lineHeight: 1.08 },
    chest: { x: 540, y: 1002, size: 27, maxWidth: 880, color: '#F5A21F', font: 'body', weight: 800, uppercase: true, tracking: 7 },
    college: { x: 540, y: 1064, size: 31, minSize: 22, maxWidth: 900, maxLines: 2, color: '#E7E9F5', font: 'body', weight: 600, lineHeight: 1.2 },
    program: { x: 540, y: 1168, size: 34, minSize: 24, maxWidth: 900, maxLines: 2, color: '#FFFFFF', font: 'body', weight: 800, lineHeight: 1.15 },
    gateway: { x: 540, y: 1238, size: 22, maxWidth: 900, color: '#AEB6D6', font: 'body', weight: 700, uppercase: true, tracking: 8 },
    fest: { x: 540, y: 1296, size: 20, maxWidth: 900, color: '#6E7799', font: 'body', weight: 700, uppercase: true, tracking: 11 },
  },
  medal: {
    1: { band: '#F5A21F', ink: '#1A1408', label: 'First place' },
    2: { band: '#D9DCE6', ink: '#20232B', label: 'Second place' },
    3: { band: '#D08A4E', ink: '#241505', label: 'Third place' },
  },
}

const imageCache = new Map<string, Promise<HTMLImageElement | null>>()

function loadImage(src: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null)
  const cached = imageCache.get(src)
  if (cached) return cached
  const pending = new Promise<HTMLImageElement | null>((resolve) => {
    const image = new Image()
    // Same-origin or data URL only: a cross-origin photo would taint the canvas and
    // the download would fail, so a photo that cannot be drawn falls back to initials.
    image.crossOrigin = 'anonymous'
    image.onload = () => resolve(image)
    image.onerror = () => resolve(null)
    image.src = src
  })
  imageCache.set(src, pending)
  return pending
}

function fontFor(field: PosterField, size: number): string {
  const family = field.font === 'display' ? DISPLAY : field.font === 'title' ? 'Georgia, serif' : BODY
  return `${field.weight ?? 700} ${size}px ${family}`
}

function applyTracking(ctx: CanvasRenderingContext2D, px?: number): void {
  // letterSpacing is Chrome 99+; where it is missing the text still draws, just tighter.
  try {
    ;(ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = px ? `${px}px` : '0px'
  } catch {
    /* older engines keep the default spacing */
  }
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let line = ''
  for (const word of words) {
    const next = line ? `${line} ${word}` : word
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line)
      line = word
    } else {
      line = next
    }
  }
  if (line) lines.push(line)
  return lines.length ? lines : ['']
}

function trimToWidth(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text
  let cut = text
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > maxWidth) cut = cut.slice(0, -1)
  return `${cut.trimEnd()}…`
}

/** Draw one field, shrinking to fit the box before cutting a line short. */
function drawField(ctx: CanvasRenderingContext2D, field: PosterField, value: string): void {
  const text = (field.uppercase ? value.toUpperCase() : value).trim()
  if (!text) return
  const maxLines = field.maxLines ?? 1
  const minSize = field.minSize ?? field.size
  let size = field.size
  let lines: string[] = []

  for (; size >= minSize; size -= 2) {
    ctx.font = fontFor(field, size)
    applyTracking(ctx, field.tracking ? (field.tracking * size) / field.size : undefined)
    lines = wrap(ctx, text, field.maxWidth)
    if (lines.length <= maxLines) break
  }
  if (lines.length > maxLines) {
    ctx.font = fontFor(field, minSize)
    applyTracking(ctx, field.tracking ? (field.tracking * minSize) / field.size : undefined)
    lines = wrap(ctx, text, field.maxWidth).slice(0, maxLines)
    lines[maxLines - 1] = trimToWidth(ctx, lines[maxLines - 1], field.maxWidth)
  }

  const lineHeight = size * (field.lineHeight ?? 1.15)
  // `y` is the centre of the block, so a second line grows away from it evenly.
  const first = field.y - ((lines.length - 1) * lineHeight) / 2
  ctx.fillStyle = field.color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  lines.forEach((line, index) => ctx.fillText(line, field.x, first + index * lineHeight))
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

function paintBase(ctx: CanvasRenderingContext2D, template: PosterTemplate): void {
  const { width, height } = template
  const wash = ctx.createLinearGradient(0, 0, width * 0.4, height)
  wash.addColorStop(0, '#1A2150')
  wash.addColorStop(0.55, '#121736')
  wash.addColorStop(1, '#0B0D18')
  ctx.fillStyle = wash
  ctx.fillRect(0, 0, width, height)

  // Two gold rules and four corner brackets: the frame stays inside the artwork's edge.
  ctx.strokeStyle = 'rgba(245,162,31,0.55)'
  ctx.lineWidth = 3
  ctx.strokeRect(34, 34, width - 68, height - 68)
  ctx.strokeStyle = 'rgba(245,162,31,0.2)'
  ctx.lineWidth = 1.5
  ctx.strokeRect(50, 50, width - 100, height - 100)
  ctx.strokeStyle = 'rgba(245,162,31,0.85)'
  ctx.lineWidth = 5
  const corner = 46
  const inset = 34
  const corners: Array<[number, number, number, number]> = [
    [inset, inset, 1, 1],
    [width - inset, inset, -1, 1],
    [inset, height - inset, 1, -1],
    [width - inset, height - inset, -1, -1],
  ]
  corners.forEach(([x, y, dx, dy]) => {
    ctx.beginPath()
    ctx.moveTo(x + dx * corner, y)
    ctx.lineTo(x, y)
    ctx.lineTo(x, y + dy * corner)
    ctx.stroke()
  })
}

function paintPhoto(ctx: CanvasRenderingContext2D, template: PosterTemplate, entry: PosterEntry, photo: HTMLImageElement | null): void {
  const { x, y, size, ring, ringColor } = template.photo
  const radius = size / 2
  ctx.save()
  ctx.beginPath()
  ctx.arc(x, y, radius + ring, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(255,255,255,0.06)'
  ctx.fill()
  ctx.lineWidth = ring
  ctx.strokeStyle = ringColor
  ctx.stroke()

  ctx.beginPath()
  ctx.arc(x, y, radius, 0, Math.PI * 2)
  ctx.closePath()
  ctx.clip()
  if (photo) {
    // Cover-fit inside the circle, centred on the face end of the frame.
    const scale = Math.max((radius * 2) / photo.width, (radius * 2) / photo.height)
    const w = photo.width * scale
    const h = photo.height * scale
    ctx.drawImage(photo, x - w / 2, y - h * 0.42, w, h)
  } else {
    const wash = ctx.createLinearGradient(x - radius, y - radius, x + radius, y + radius)
    wash.addColorStop(0, '#2B388E')
    wash.addColorStop(1, '#1A2150')
    ctx.fillStyle = wash
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
    ctx.fillStyle = 'rgba(245,162,31,0.92)'
    ctx.font = fontFor({ ...template.fields.name, font: 'display', weight: 800 }, Math.round(size * 0.42))
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(initials(entry.name || entry.college), x, y + size * 0.02)
  }
  ctx.restore()
}

/**
 * Paint the official artwork for this place. False means the artwork could not be used
 * (it failed to load, or the entry has no name to print) and the drawn template takes
 * over. Nothing is left half-drawn on the canvas when it returns false.
 */
async function paintArtworkPoster(canvas: HTMLCanvasElement, entry: PosterEntry): Promise<boolean> {
  // An entry with no name would print a made-up one on his artwork; the drawn template
  // carries the program and the college instead, so it keeps that case.
  if (!entry.name.trim()) return false
  try {
    const dataUrl = await generateWinnerPosterDataUrl({
      place: entry.place,
      studentName: entry.name,
      programName: entry.program,
      photoUrl: entry.photoUrl,
    })
    const art = await loadImage(dataUrl)
    const ctx = canvas.getContext('2d')
    if (!art || !ctx) return false
    canvas.width = art.naturalWidth || 1080
    canvas.height = art.naturalHeight || 1440
    ctx.drawImage(art, 0, 0, canvas.width, canvas.height)
    return true
  } catch {
    return false
  }
}

export async function paintPoster(
  canvas: HTMLCanvasElement,
  entry: PosterEntry,
  template?: PosterTemplate,
): Promise<void> {
  if (!template && (await paintArtworkPoster(canvas, entry))) return
  const paint = template ?? POSTER_TEMPLATE

  const ctx = canvas.getContext('2d')
  if (!ctx) return
  canvas.width = paint.width
  canvas.height = paint.height

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready
    } catch {
      /* the poster still draws in the fallback face */
    }
  }

  const [wordmark, crest, photo] = await Promise.all([
    loadImage(paint.wordmark.src),
    loadImage(paint.crest.src),
    entry.photoUrl ? loadImage(entry.photoUrl) : Promise.resolve(null),
  ])

  paintBase(ctx, paint)

  if (paint.background) {
    const art = await loadImage(paint.background.src)
    if (art) {
      const scale = Math.max(paint.width / art.width, paint.height / art.height)
      const w = art.width * scale
      const h = art.height * scale
      ctx.drawImage(art, (paint.width - w) / 2, (paint.height - h) / 2, w, h)
      if (paint.background.tint) {
        ctx.fillStyle = paint.background.tint
        ctx.fillRect(0, 0, paint.width, paint.height)
      }
    }
  }

  if (crest) {
    ctx.save()
    ctx.globalAlpha = paint.crest.alpha
    const ratio = paint.crest.size / crest.width
    ctx.drawImage(crest, paint.crest.x - paint.crest.size / 2, paint.crest.y - (crest.height * ratio) / 2, paint.crest.size, crest.height * ratio)
    ctx.restore()
  }

  if (wordmark) {
    const ratio = paint.wordmark.width / wordmark.width
    ctx.drawImage(wordmark, paint.wordmark.x - paint.wordmark.width / 2, paint.wordmark.y - (wordmark.height * ratio) / 2, paint.wordmark.width, wordmark.height * ratio)
  }

  paintPhoto(ctx, paint, entry, photo)

  const medal = paint.medal[entry.place]
  drawField(ctx, { ...paint.fields.place, color: medal.band }, `${entry.place}${entry.place === 1 ? 'ST' : entry.place === 2 ? 'ND' : 'RD'}`)
  drawField(ctx, { ...paint.fields.placeLabel, color: medal.band }, medal.label)
  drawField(ctx, paint.fields.name, entry.name)
  drawField(ctx, paint.fields.chest, entry.chest)
  drawField(ctx, paint.fields.college, entry.college)
  drawField(ctx, paint.fields.program, entry.program)
  drawField(ctx, paint.fields.gateway, entry.gateway)
  drawField(ctx, paint.fields.fest, entry.caption || 'Thanafus 7.0 · CDIC Inter-Collegiate Fest 2026–27')
}

/** A poster drawn off-screen, ready to save. Null when the browser refuses the canvas. */
export async function posterBlob(entry: PosterEntry, template?: PosterTemplate): Promise<Blob | null> {
  const canvas = document.createElement('canvas')
  await paintPoster(canvas, entry, template)
  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), 'image/png')
    } catch {
      resolve(null)
    }
  })
}

export function posterFileName(entry: PosterEntry): string {
  const slug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 40)
  const who = slug(entry.name) || slug(entry.college) || 'winner'
  return `thanafus-${entry.place}-${who}-${slug(entry.program) || 'program'}.png`.replace(/-+/g, '-')
}

export async function downloadPoster(entry: PosterEntry, template?: PosterTemplate): Promise<boolean> {
  const blob = await posterBlob(entry, template)
  if (!blob) return false
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = posterFileName(entry)
  document.body.appendChild(link)
  link.click()
  link.remove()
  // The download has started; the object URL is only needed for the click.
  setTimeout(() => URL.revokeObjectURL(url), 4000)
  return true
}

/**
 * One rule for what a poster prints, shared by the public page and the admin preview.
 * Names and chest numbers come from the entry's students; a group entry prints its own
 * team name when it has one, and only the places that exist are ever printed.
 */
export function posterEntryFrom(
  source: {
    place: PosterPlace
    program: string
    gateway: string
    teamName?: string
    codeLetter?: string
    collegeName?: string
  },
  people: Array<{ fullName?: string; chestNumber?: string }>,
  photoUrl?: string,
): PosterEntry {
  const named = people.map((person) => (person.fullName ?? '').trim()).filter(Boolean)
  const chests = people.map((person) => (person.chestNumber ?? '').trim()).filter(Boolean)
  const team = (source.teamName ?? '').trim()
  const name =
    team ||
    (named.length
      ? `${named.slice(0, 2).join(' & ')}${named.length > 2 ? ` + ${named.length - 2} more` : ''}`
      : source.codeLetter
        ? `Entry ${source.codeLetter}`
        : // Nothing names this entry - its student record is gone and the entry carries
          // no code. Printing a made-up name on a poster would be worse than printing
          // none, so the line stays empty and the college and program carry it.
          '')
  const chest = chests.length > 1 ? `${chests[0]} + ${chests.length - 1} more` : chests[0] ?? ''
  return {
    place: source.place,
    program: source.program,
    gateway: source.gateway,
    name,
    chest: chest ? `Chest no ${chest}` : '',
    college: source.collegeName ?? '',
    photoUrl,
  }
}
/**
 * The results poster.
 *
 * One drawing routine paints the poster for the public results page, the admin
 * preview and the download, so what the admin sees is exactly what a student saves.
 *
 * His artwork replaces this template later, and that is two edits and nothing else:
 *   1. point `background.src` at his image (keep the 1080 x 1350 frame), and
 *   2. move the numbers under `photo` and `fields` to where his layout wants them.
 * No component reads a coordinate of its own; everything goes through this file.
 */

export type PosterPlace = 1 | 2 | 3

/** Everything one poster prints. The public page and the admin both build this. */
export interface PosterEntry {
  place: PosterPlace
  program: string
  gateway: string
  name: string
  chest: string
  college: string
  /** A data URL or same-origin URL. Empty draws the initials instead. */
  photoUrl?: string
  /** A second line under the name, for a team entry ("10 members"). */
  caption?: string
}

type PosterFont = 'display' | 'body' | 'title'

interface PosterField {
  /** Centre of the text block, in poster pixels. */
  x: number
  y: number
  size: number
  /** The smallest size the text may shrink to before it is cut with an ellipsis. */
  minSize?: number
  maxWidth: number
  maxLines?: number
  color: string
  font: PosterFont
  weight?: number
  uppercase?: boolean
  /** Extra space between letters, in pixels. */
  tracking?: number
  lineHeight?: number
}

export interface PosterTemplate {
  id: string
  width: number
  height: number
  /** His artwork. Drawn first, cover-fit, over the base colour. */
  background: { src: string; tint?: string } | null
  wordmark: { src: string; x: number; y: number; width: number }
  crest: { src: string; x: number; y: number; size: number; alpha: number }
  photo: { x: number; y: number; size: number; ring: number; ringColor: string }
  fields: {
    place: PosterField
    placeLabel: PosterField
    name: PosterField
    chest: PosterField
    college: PosterField
    program: PosterField
    gateway: PosterField
    fest: PosterField
  }
  medal: Record<PosterPlace, { band: string; ink: string; label: string }>
}

const BODY = 'Nunito, "Baloo Chettan 2", Arial, sans-serif'
const DISPLAY = '"Big Shoulders", Nunito, Arial, sans-serif'

export const POSTER_TEMPLATE: PosterTemplate = {
  id: 'thanafus-results-2026',
  width: 1080,
  height: 1350,
  background: null,
  wordmark: { src: '/festival/assets/brand-wordmark.webp', x: 540, y: 104, width: 300 },
  crest: { src: '/thanafus-crest.png', x: 128, y: 1168, size: 250, alpha: 0.09 },
  photo: { x: 540, y: 650, size: 384, ring: 9, ringColor: '#F5A21F' },
  fields: {
    place: { x: 540, y: 306, size: 148, minSize: 96, maxWidth: 760, color: '#F5A21F', font: 'display', weight: 800 },
    placeLabel: { x: 540, y: 396, size: 27, maxWidth: 760, color: '#F5A21F', font: 'body', weight: 800, uppercase: true, tracking: 15 },
    name: { x: 540, y: 908, size: 58, minSize: 34, maxWidth: 880, maxLines: 2, color: '#FFFFFF', font: 'body', weight: 800, uppercase: true, lineHeight: 1.08 },
    chest: { x: 540, y: 1002, size: 27, maxWidth: 880, color: '#F5A21F', font: 'body', weight: 800, uppercase: true, tracking: 7 },
    college: { x: 540, y: 1064, size: 31, minSize: 22, maxWidth: 900, maxLines: 2, color: '#E7E9F5', font: 'body', weight: 600, lineHeight: 1.2 },
    program: { x: 540, y: 1168, size: 34, minSize: 24, maxWidth: 900, maxLines: 2, color: '#FFFFFF', font: 'body', weight: 800, lineHeight: 1.15 },
    gateway: { x: 540, y: 1238, size: 22, maxWidth: 900, color: '#AEB6D6', font: 'body', weight: 700, uppercase: true, tracking: 8 },
    fest: { x: 540, y: 1296, size: 20, maxWidth: 900, color: '#6E7799', font: 'body', weight: 700, uppercase: true, tracking: 11 },
  },
  medal: {
    1: { band: '#F5A21F', ink: '#1A1408', label: 'First place' },
    2: { band: '#D9DCE6', ink: '#20232B', label: 'Second place' },
    3: { band: '#D08A4E', ink: '#241505', label: 'Third place' },
  },
}

const imageCache = new Map<string, Promise<HTMLImageElement | null>>()

function loadImage(src: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null)
  const cached = imageCache.get(src)
  if (cached) return cached
  const pending = new Promise<HTMLImageElement | null>((resolve) => {
    const image = new Image()
    // Same-origin or data URL only: a cross-origin photo would taint the canvas and
    // the download would fail, so a photo that cannot be drawn falls back to initials.
    image.crossOrigin = 'anonymous'
    image.onload = () => resolve(image)
    image.onerror = () => resolve(null)
    image.src = src
  })
  imageCache.set(src, pending)
  return pending
}

function fontFor(field: PosterField, size: number): string {
  const family = field.font === 'display' ? DISPLAY : field.font === 'title' ? 'Georgia, serif' : BODY
  return `${field.weight ?? 700} ${size}px ${family}`
}

function applyTracking(ctx: CanvasRenderingContext2D, px?: number): void {
  // letterSpacing is Chrome 99+; where it is missing the text still draws, just tighter.
  try {
    ;(ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = px ? `${px}px` : '0px'
  } catch {
    /* older engines keep the default spacing */
  }
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let line = ''
  for (const word of words) {
    const next = line ? `${line} ${word}` : word
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line)
      line = word
    } else {
      line = next
    }
  }
  if (line) lines.push(line)
  return lines.length ? lines : ['']
}

function trimToWidth(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text
  let cut = text
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > maxWidth) cut = cut.slice(0, -1)
  return `${cut.trimEnd()}…`
}

/** Draw one field, shrinking to fit the box before cutting a line short. */
function drawField(ctx: CanvasRenderingContext2D, field: PosterField, value: string): void {
  const text = (field.uppercase ? value.toUpperCase() : value).trim()
  if (!text) return
  const maxLines = field.maxLines ?? 1
  const minSize = field.minSize ?? field.size
  let size = field.size
  let lines: string[] = []

  for (; size >= minSize; size -= 2) {
    ctx.font = fontFor(field, size)
    applyTracking(ctx, field.tracking ? (field.tracking * size) / field.size : undefined)
    lines = wrap(ctx, text, field.maxWidth)
    if (lines.length <= maxLines) break
  }
  if (lines.length > maxLines) {
    ctx.font = fontFor(field, minSize)
    applyTracking(ctx, field.tracking ? (field.tracking * minSize) / field.size : undefined)
    lines = wrap(ctx, text, field.maxWidth).slice(0, maxLines)
    lines[maxLines - 1] = trimToWidth(ctx, lines[maxLines - 1], field.maxWidth)
  }

  const lineHeight = size * (field.lineHeight ?? 1.15)
  // `y` is the centre of the block, so a second line grows away from it evenly.
  const first = field.y - ((lines.length - 1) * lineHeight) / 2
  ctx.fillStyle = field.color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  lines.forEach((line, index) => ctx.fillText(line, field.x, first + index * lineHeight))
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

function paintBase(ctx: CanvasRenderingContext2D, template: PosterTemplate): void {
  const { width, height } = template
  const wash = ctx.createLinearGradient(0, 0, width * 0.4, height)
  wash.addColorStop(0, '#1A2150')
  wash.addColorStop(0.55, '#121736')
  wash.addColorStop(1, '#0B0D18')
  ctx.fillStyle = wash
  ctx.fillRect(0, 0, width, height)

  // Two gold rules and four corner brackets: the frame stays inside the artwork's edge.
  ctx.strokeStyle = 'rgba(245,162,31,0.55)'
  ctx.lineWidth = 3
  ctx.strokeRect(34, 34, width - 68, height - 68)
  ctx.strokeStyle = 'rgba(245,162,31,0.2)'
  ctx.lineWidth = 1.5
  ctx.strokeRect(50, 50, width - 100, height - 100)
  ctx.strokeStyle = 'rgba(245,162,31,0.85)'
  ctx.lineWidth = 5
  const corner = 46
  const inset = 34
  const corners: Array<[number, number, number, number]> = [
    [inset, inset, 1, 1],
    [width - inset, inset, -1, 1],
    [inset, height - inset, 1, -1],
    [width - inset, height - inset, -1, -1],
  ]
  corners.forEach(([x, y, dx, dy]) => {
    ctx.beginPath()
    ctx.moveTo(x + dx * corner, y)
    ctx.lineTo(x, y)
    ctx.lineTo(x, y + dy * corner)
    ctx.stroke()
  })
}

function paintPhoto(ctx: CanvasRenderingContext2D, template: PosterTemplate, entry: PosterEntry, photo: HTMLImageElement | null): void {
  const { x, y, size, ring, ringColor } = template.photo
  const radius = size / 2
  ctx.save()
  ctx.beginPath()
  ctx.arc(x, y, radius + ring, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(255,255,255,0.06)'
  ctx.fill()
  ctx.lineWidth = ring
  ctx.strokeStyle = ringColor
  ctx.stroke()

  ctx.beginPath()
  ctx.arc(x, y, radius, 0, Math.PI * 2)
  ctx.closePath()
  ctx.clip()
  if (photo) {
    // Cover-fit inside the circle, centred on the face end of the frame.
    const scale = Math.max((radius * 2) / photo.width, (radius * 2) / photo.height)
    const w = photo.width * scale
    const h = photo.height * scale
    ctx.drawImage(photo, x - w / 2, y - h * 0.42, w, h)
  } else {
    const wash = ctx.createLinearGradient(x - radius, y - radius, x + radius, y + radius)
    wash.addColorStop(0, '#2B388E')
    wash.addColorStop(1, '#1A2150')
    ctx.fillStyle = wash
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
    ctx.fillStyle = 'rgba(245,162,31,0.92)'
    ctx.font = fontFor({ ...template.fields.name, font: 'display', weight: 800 }, Math.round(size * 0.42))
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(initials(entry.name || entry.college), x, y + size * 0.02)
  }
  ctx.restore()
}

export async function paintPoster(
  canvas: HTMLCanvasElement,
  entry: PosterEntry,
  template: PosterTemplate = POSTER_TEMPLATE,
): Promise<void> {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  canvas.width = template.width
  canvas.height = template.height

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready
    } catch {
      /* the poster still draws in the fallback face */
    }
  }

  const [wordmark, crest, photo] = await Promise.all([
    loadImage(template.wordmark.src),
    loadImage(template.crest.src),
    entry.photoUrl ? loadImage(entry.photoUrl) : Promise.resolve(null),
  ])

  paintBase(ctx, template)

  if (template.background) {
    const art = await loadImage(template.background.src)
    if (art) {
      const scale = Math.max(template.width / art.width, template.height / art.height)
      const w = art.width * scale
      const h = art.height * scale
      ctx.drawImage(art, (template.width - w) / 2, (template.height - h) / 2, w, h)
      if (template.background.tint) {
        ctx.fillStyle = template.background.tint
        ctx.fillRect(0, 0, template.width, template.height)
      }
    }
  }

  if (crest) {
    ctx.save()
    ctx.globalAlpha = template.crest.alpha
    const ratio = template.crest.size / crest.width
    ctx.drawImage(crest, template.crest.x - template.crest.size / 2, template.crest.y - (crest.height * ratio) / 2, template.crest.size, crest.height * ratio)
    ctx.restore()
  }

  if (wordmark) {
    const ratio = template.wordmark.width / wordmark.width
    ctx.drawImage(wordmark, template.wordmark.x - template.wordmark.width / 2, template.wordmark.y - (wordmark.height * ratio) / 2, template.wordmark.width, wordmark.height * ratio)
  }

  paintPhoto(ctx, template, entry, photo)

  const medal = template.medal[entry.place]
  drawField(ctx, { ...template.fields.place, color: medal.band }, `${entry.place}${entry.place === 1 ? 'ST' : entry.place === 2 ? 'ND' : 'RD'}`)
  drawField(ctx, { ...template.fields.placeLabel, color: medal.band }, medal.label)
  drawField(ctx, template.fields.name, entry.name)
  drawField(ctx, template.fields.chest, entry.chest)
  drawField(ctx, template.fields.college, entry.college)
  drawField(ctx, template.fields.program, entry.program)
  drawField(ctx, template.fields.gateway, entry.gateway)
  drawField(ctx, template.fields.fest, entry.caption || 'Thanafus 7.0 · CDIC Inter-Collegiate Fest 2026–27')
}

/** A poster drawn off-screen, ready to save. Null when the browser refuses the canvas. */
export async function posterBlob(entry: PosterEntry, template: PosterTemplate = POSTER_TEMPLATE): Promise<Blob | null> {
  const canvas = document.createElement('canvas')
  await paintPoster(canvas, entry, template)
  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), 'image/png')
    } catch {
      resolve(null)
    }
  })
}

export function posterFileName(entry: PosterEntry): string {
  const slug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 40)
  const who = slug(entry.name) || slug(entry.college) || 'winner'
  return `thanafus-${entry.place}-${who}-${slug(entry.program) || 'program'}.png`.replace(/-+/g, '-')
}

export async function downloadPoster(entry: PosterEntry, template: PosterTemplate = POSTER_TEMPLATE): Promise<boolean> {
  const blob = await posterBlob(entry, template)
  if (!blob) return false
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = posterFileName(entry)
  document.body.appendChild(link)
  link.click()
  link.remove()
  // The download has started; the object URL is only needed for the click.
  setTimeout(() => URL.revokeObjectURL(url), 4000)
  return true
}

/**
 * One rule for what a poster prints, shared by the public page and the admin preview.
 * Names and chest numbers come from the entry's students; a group entry prints its own
 * team name when it has one, and only the places that exist are ever printed.
 */
export function posterEntryFrom(
  source: {
    place: PosterPlace
    program: string
    gateway: string
    teamName?: string
    codeLetter?: string
    collegeName?: string
  },
  people: Array<{ fullName?: string; chestNumber?: string }>,
  photoUrl?: string,
): PosterEntry {
  const named = people.map((person) => (person.fullName ?? '').trim()).filter(Boolean)
  const chests = people.map((person) => (person.chestNumber ?? '').trim()).filter(Boolean)
  const team = (source.teamName ?? '').trim()
  const name =
    team ||
    (named.length
      ? `${named.slice(0, 2).join(' & ')}${named.length > 2 ? ` + ${named.length - 2} more` : ''}`
      : source.codeLetter
        ? `Entry ${source.codeLetter}`
        : // Nothing names this entry - its student record is gone and the entry carries
          // no code. Printing a made-up name on a poster would be worse than printing
          // none, so the line stays empty and the college and program carry it.
          '')
  const chest = chests.length > 1 ? `${chests[0]} + ${chests.length - 1} more` : chests[0] ?? ''
  return {
    place: source.place,
    program: source.program,
    gateway: source.gateway,
    name,
    chest: chest ? `Chest no ${chest}` : '',
    college: source.collegeName ?? '',
    photoUrl,
  }
}
