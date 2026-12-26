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

  // The poster prints in Inter. Wait for it, or the first poster after a cold load would
  // come out in the fallback face and look nothing like his artwork.
  if (typeof document !== 'undefined' && document.fonts) {
    try {
      await document.fonts.load('700 50px Inter')
      await document.fonts.ready
    } catch {
      /* the poster still draws in the fallback face */
    }
  }

  ctx.drawImage(bgImg, 0, 0, w, h)

  // Scale coordinates proportionally from 1080x1440 reference
  const sx = w / 1080
  const sy = h / 1440

  // Resolve participant photo (inline -> cache -> remote fetch)
  let resolvedPhoto = params.photoUrl || (params.participantId ? cachedPhoto(params.participantId) : '')
  if (!resolvedPhoto && params.participantId) {
    resolvedPhoto = (await fetchParticipantPhoto(params.participantId)) || ''
  }

  // Draw student photo inside the black rounded frame (exact 72..384 x 688..1103, r=37)
  // 1px bleed ensures zero black border remains around the rounded shape.
  const boxX = Math.round(71 * sx)
  const boxY = Math.round(687 * sy)
  const boxW = Math.round(315 * sx)
  const boxH = Math.round(418 * sy)
  const radius = Math.round(37 * sx)

  if (resolvedPhoto) {
    try {
      // Preserve the medal + ribbon sitting over the top-right corner of the frame
      // by flood-filling only the dark interior slot before drawing the student photo.
      const frameSnap = ctx.getImageData(boxX, boxY, boxW, boxH)
      const snapData = frameSnap.data
      const totalPx = boxW * boxH
      const visited = new Uint8Array(totalPx)
      const queue = new Int32Array(totalPx)
      let head = 0
      let tail = 0

      const seedX = Math.floor(boxW * 0.25)
      const seedY = Math.floor(boxH * 0.5)
      const seedIdx = seedY * boxW + seedX
      visited[seedIdx] = 1
      queue[tail++] = seedIdx

      while (head < tail) {
        const idx = queue[head++]
        const px = idx % boxW
        const py = (idx - px) / boxW
        const neighbors = [
          px > 0 ? idx - 1 : -1,
          px + 1 < boxW ? idx + 1 : -1,
          py > 0 ? idx - boxW : -1,
          py + 1 < boxH ? idx + boxW : -1,
        ]
        for (const nIdx of neighbors) {
          if (nIdx < 0 || visited[nIdx]) continue
          const o = nIdx * 4
          const lum = Math.max(snapData[o], snapData[o + 1], snapData[o + 2])
          if (lum <= 34) {
            visited[nIdx] = 1
            queue[tail++] = nIdx
          }
        }
      }

      const medalCanvas = document.createElement('canvas')
      medalCanvas.width = boxW
      medalCanvas.height = boxH
      const medalCtx = medalCanvas.getContext('2d')
      if (medalCtx) {
        const medalImg = medalCtx.createImageData(boxW, boxH)
        const mData = medalImg.data
        for (let i = 0; i < totalPx; i++) {
          if (visited[i]) continue
          const o = i * 4
          const px = i % boxW
          const py = (i - px) / boxW
          const nearSlot =
            (px > 0 && visited[i - 1]) ||
            (px + 1 < boxW && visited[i + 1]) ||
            (py > 0 && visited[i - boxW]) ||
            (py + 1 < boxH && visited[i + boxW])
          mData[o] = snapData[o]
          mData[o + 1] = snapData[o + 1]
          mData[o + 2] = snapData[o + 2]
          if (nearSlot) {
            const lum = Math.max(snapData[o], snapData[o + 1], snapData[o + 2])
            mData[o + 3] = Math.max(0, Math.min(255, Math.round(((lum - 16) / 28) * 255)))
          } else {
            mData[o + 3] = 255
          }
        }
        medalCtx.putImageData(medalImg, 0, 0)
      }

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
      if (medalCtx) {
        ctx.drawImage(medalCanvas, boxX, boxY)
      }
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

  // The placeholder words sit on his textured gold. A flat fill reads as a lighter band,
  // so the strip is rebuilt from itself: shrunk to a few pixels and blown back up, which
  // erases the letters but keeps this exact patch's tone and lighting.
  const blurCanvas = document.createElement('canvas')
  blurCanvas.width = Math.max(8, Math.round(textAreaW / 10))
  blurCanvas.height = Math.max(4, Math.round(textAreaH / 10))
  const blurCtx = blurCanvas.getContext('2d')
  if (blurCtx) {
    blurCtx.drawImage(canvas, textAreaX, textAreaY, textAreaW, textAreaH, 0, 0, blurCanvas.width, blurCanvas.height)
    ctx.imageSmoothingEnabled = true
    ctx.drawImage(blurCanvas, 0, 0, blurCanvas.width, blurCanvas.height, textAreaX, textAreaY, textAreaW, textAreaH)
  }

  // Draw Student Name & Program Name cleanly
  const maxTextW = Math.round(590 * sx)
  const nameX = Math.round(412 * sx)
  const nameY = Math.round(935 * sy)
  const progY = Math.round(998 * sy)
  const collegeY = Math.round(1032 * sy)

  ctx.save()
  ctx.fillStyle = '#111015'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'

  const cleanName = params.studentName.trim() || 'Winner'
  const nameMin = Math.round(26 * sx)
  let nameSize = Math.round(50 * sx)
  ctx.font = `700 ${nameSize}px Inter, system-ui, sans-serif`
  while (ctx.measureText(cleanName).width > maxTextW && nameSize > nameMin) {
    nameSize -= 2
    ctx.font = `700 ${nameSize}px Inter, system-ui, sans-serif`
  }
  // A name that still does not fit at the smallest size wraps onto a second line, and the
  // program line moves down by that line so the two never touch.
  let nameLines = [cleanName]
  if (ctx.measureText(cleanName).width > maxTextW) {
    const words = cleanName.split(/\s+/).filter(Boolean)
    const lines: string[] = []
    let line = ''
    for (const word of words) {
      const next = line ? `${line} ${word}` : word
      if (line && ctx.measureText(next).width > maxTextW) {
        lines.push(line)
        line = word
      } else {
        line = next
      }
    }
    if (line) lines.push(line)
    nameLines = lines.length > 1 ? lines : [cleanName]
  }
  const nameLineH = Math.round(nameSize * 1.12)
  nameLines.forEach((line, index) => ctx.fillText(line, nameX, nameY + index * nameLineH, maxTextW))

  const cleanProg = params.programName.trim()
  const progMin = Math.round(20 * sx)
  let progSize = Math.round(46 * sx)
  ctx.font = `700 ${progSize}px Inter, system-ui, sans-serif`
  while (ctx.measureText(cleanProg).width > maxTextW && progSize > progMin) {
    progSize -= 2
    ctx.font = `700 ${progSize}px Inter, system-ui, sans-serif`
  }
  // A program name that still does not fit wraps onto a second line, so it never runs off
  // the artwork. Each line keeps the width limit as a last guard.
  let progLines = [cleanProg]
  if (ctx.measureText(cleanProg).width > maxTextW) {
    const words = cleanProg.split(/\s+/).filter(Boolean)
    const lines: string[] = []
    let line = ''
    for (const word of words) {
      const next = line ? `${line} ${word}` : word
      if (line && ctx.measureText(next).width > maxTextW) {
        lines.push(line)
        line = word
      } else {
        line = next
      }
    }
    if (line) lines.push(line)
    progLines = lines
  }
  const progLineH = Math.round(progSize * 1.12)
  const progYShifted = progY + (nameLines.length - 1) * nameLineH
  progLines.forEach((line, index) => ctx.fillText(line, nameX, progYShifted + index * progLineH, maxTextW))

  if (params.collegeName?.trim()) {
    ctx.fillStyle = 'rgba(17,16,21,0.78)'
    ctx.font = `600 ${Math.round(21 * sx)}px Inter, system-ui, sans-serif`
    ctx.fillText(params.collegeName.trim(), nameX, progYShifted + (progLines.length - 1) * progLineH + (collegeY - progY), maxTextW)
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
