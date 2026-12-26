import { cachedPhoto, fetchParticipantPhoto } from '@/lib/participantPhotos'

export type WinnerPlace = 1 | 2 | 3

export const DEFAULT_WINNER_POSTERS: Record<WinnerPlace, string> = {
  1: '/posters/winner-1st.jpg',
  2: '/posters/winner-2nd.jpg',
  3: '/posters/winner-3rd.jpg',
}

const WINNER_STORAGE_KEY = 'thanafus-winner-poster-templates-v1'

export function loadWinnerPosterTemplates(): Record<WinnerPlace, string> {
  if (typeof window === 'undefined') return { ...DEFAULT_WINNER_POSTERS }
  try {
    const raw = window.localStorage.getItem(WINNER_STORAGE_KEY)
    if (!raw) return { ...DEFAULT_WINNER_POSTERS }
    const parsed = JSON.parse(raw) as Partial<Record<'1' | '2' | '3', string>>
    return {
      1: parsed['1'] || DEFAULT_WINNER_POSTERS[1],
      2: parsed['2'] || DEFAULT_WINNER_POSTERS[2],
      3: parsed['3'] || DEFAULT_WINNER_POSTERS[3],
    }
  } catch {
    return { ...DEFAULT_WINNER_POSTERS }
  }
}

export function saveWinnerPosterTemplates(templates: Record<WinnerPlace, string>): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(WINNER_STORAGE_KEY, JSON.stringify(templates))
  } catch {
    // Ignore storage quota errors.
  }
}

function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + w - r, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + r)
  ctx.lineTo(x + w, y + h - r)
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  ctx.lineTo(x + r, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.closePath()
}

export interface WinnerPosterParams {
  place: WinnerPlace
  studentName: string
  programName: string
  collegeName?: string
  participantId?: string
  photoUrl?: string
  templateOverride?: string
}

/**
 * Generates an official 1080x1440 Winner Poster PNG DataURL with:
 * - Exact template matching place (1st / 2nd / 3rd)
 * - Student's photo auto-fitted inside the left rounded frame
 * - Student's Name & Program Name drawn cleanly in the text zone
 */
export async function generateWinnerPosterDataUrl(params: WinnerPosterParams): Promise<string> {
  const templates = loadWinnerPosterTemplates()
  const templateSrc = params.templateOverride || templates[params.place] || DEFAULT_WINNER_POSTERS[params.place]
  const bgImg = await loadImg(templateSrc)

  const w = bgImg.naturalWidth || 1080
  const h = bgImg.naturalHeight || 1440
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas unavailable')

  ctx.drawImage(bgImg, 0, 0, w, h)

  // Scale coordinates proportionally from 1080x1440 reference
  const sx = w / 1080
  const sy = h / 1440

  // Resolve participant photo (inline -> cache -> remote fetch)
  let resolvedPhoto = params.photoUrl || (params.participantId ? cachedPhoto(params.participantId) : '')
  if (!resolvedPhoto && params.participantId) {
    resolvedPhoto = (await fetchParticipantPhoto(params.participantId)) || ''
  }

  // Draw student photo inside the black rounded frame (72, 688, 292, 412, r=34)
  const boxX = Math.round(72 * sx)
  const boxY = Math.round(688 * sy)
  const boxW = Math.round(292 * sx)
  const boxH = Math.round(412 * sy)
  const radius = Math.round(34 * sx)

  if (resolvedPhoto) {
    try {
      const pImg = await loadImg(resolvedPhoto)
      const iw = pImg.naturalWidth || pImg.width
      const ih = pImg.naturalHeight || pImg.height
      const scale = Math.max(boxW / iw, boxH / ih)
      const dw = iw * scale
      const dh = ih * scale
      const dx = boxX + (boxW - dw) / 2
      const dy = boxY + (boxH - dh) / 2

      ctx.save()
      roundRectPath(ctx, boxX, boxY, boxW, boxH, radius)
      ctx.clip()
      ctx.drawImage(pImg, dx, dy, dw, dh)
      ctx.restore()
    } catch {
      // Keep clean dark slot if photo fails to decode
    }
  } else {
    // Draw initials inside the dark slot if student has no uploaded photo
    const initials = params.studentName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((s) => s[0]?.toUpperCase() ?? '')
      .join('')
    if (initials) {
      ctx.save()
      ctx.fillStyle = '#E5C65C'
      ctx.font = `800 ${Math.round(74 * sx)}px Inter, system-ui, sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(initials, boxX + boxW / 2, boxY + boxH / 2)
      ctx.restore()
    }
  }

  // Cleanly paint over the placeholder "Name" and "Program Name" area using sampled gold gradient
  const textAreaX = Math.round(402 * sx)
  const textAreaY = Math.round(865 * sy)
  const textAreaW = Math.round(610 * sx)
  const textAreaH = Math.round(165 * sy)

  const topSample = ctx.getImageData(textAreaX, textAreaY, 1, 1).data
  const botSample = ctx.getImageData(textAreaX, textAreaY + textAreaH, 1, 1).data
  const bgGrad = ctx.createLinearGradient(0, textAreaY, 0, textAreaY + textAreaH)
  bgGrad.addColorStop(0, `rgb(${topSample[0]},${topSample[1]},${topSample[2]})`)
  bgGrad.addColorStop(1, `rgb(${botSample[0]},${botSample[1]},${botSample[2]})`)
  ctx.fillStyle = bgGrad
  ctx.fillRect(textAreaX, textAreaY, textAreaW, textAreaH)

  // Draw Student Name & Program Name cleanly
  const maxTextW = Math.round(590 * sx)
  const nameX = Math.round(412 * sx)
  const nameY = Math.round(922 * sy)
  const progY = Math.round(978 * sy)
  const collegeY = Math.round(1018 * sy)

  ctx.save()
  ctx.fillStyle = '#111015'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'

  const cleanName = params.studentName.trim() || 'Winner'
  let nameSize = Math.round(40 * sx)
  ctx.font = `800 ${nameSize}px Inter, system-ui, sans-serif`
  while (ctx.measureText(cleanName).width > maxTextW && nameSize > Math.round(24 * sx)) {
    nameSize -= 2
    ctx.font = `800 ${nameSize}px Inter, system-ui, sans-serif`
  }
  ctx.fillText(cleanName, nameX, nameY, maxTextW)

  const cleanProg = params.programName.trim()
  let progSize = Math.round(30 * sx)
  ctx.font = `700 ${progSize}px Inter, system-ui, sans-serif`
  while (ctx.measureText(cleanProg).width > maxTextW && progSize > Math.round(20 * sx)) {
    progSize -= 2
    ctx.font = `700 ${progSize}px Inter, system-ui, sans-serif`
  }
  ctx.fillText(cleanProg, nameX, progY, maxTextW)

  if (params.collegeName?.trim()) {
    ctx.fillStyle = 'rgba(17,16,21,0.78)'
    ctx.font = `600 ${Math.round(21 * sx)}px Inter, system-ui, sans-serif`
    ctx.fillText(params.collegeName.trim(), nameX, collegeY, maxTextW)
  }
  ctx.restore()

  return canvas.toDataURL('image/png')
}

export async function downloadWinnerPoster(params: WinnerPosterParams): Promise<void> {
  const dataUrl = await generateWinnerPosterDataUrl(params)
  const a = document.createElement('a')
  a.href = dataUrl
  const slug = `${params.place}-${params.programName}-${params.studentName}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  a.download = `thanafus-winner-${slug}.png`
  a.click()
}
