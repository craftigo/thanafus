/**
 * The candidate's copy of the official Gateway ID card.
 *
 * The card the admin and the college leaders print is one artwork sheet,
 * public/idcard/card-sheet-print.jpg (2048 x 1196): the front fills the left half and
 * the back the right half, with five fields as real text over the back. The candidate
 * profile downloads a PNG instead, so the same sheet is drawn here with the positions
 * from ParticipantIdCard.tsx and the millimetre type sizes from idcard.css.
 */

export interface GatewayCardPayload {
  /** Participant — the student's name. */
  fullName: string
  /** Category — Junior or Senior. */
  category: string
  /** Chest Number field on the card: the student's own code, e.g. HFZ113. */
  codeLetter: string
  /** The CDIC chest number, used for the downloaded file's name only. */
  chestNumber: string
  /** College, short name. */
  collegeShort: string
  /** College, full name. */
  collegeName: string
  /** Item — every program the student is entered in, on one line. */
  items: string
  photoUrl?: string | null
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

/* ------------------------------------------------------------------ Gateway card
 *
 * The official ID card is one artwork sheet (public/idcard/card-sheet-print.jpg,
 * 2048 x 1196): the front fills the left half and the back the right half. The admin
 * and the college leaders print it from ParticipantIdCard.tsx, where the five fields
 * are real text laid over the artwork. The candidate profile downloads a PNG instead,
 * so the same sheet is drawn onto a canvas here with the same positions, copied from
 * that component's LAYOUT, and the same millimetre type sizes from idcard.css.
 *
 * Nothing here invents a position: every number below is either the artwork's pixel
 * size or a value copied from ParticipantIdCard.tsx / src/styles/idcard.css.
 */


export const GATEWAY_CARD_SRC = '/idcard/card-sheet-print.jpg'
/** The artwork's pixel size; the card is 120mm wide, so this is 1mm on the sheet. */
const CARD_W = 2048
const CARD_H = 1196
const CARD_MM = CARD_W / 120
/** Positions as a share of the whole sheet — the same numbers as ParticipantIdCard.tsx. */
const CARD_LAYOUT = {
  photo: { left: 70.31, top: 30.27, width: 11.23, height: 18.39 },
  labelLeft: 56.5,
  labelWidth: 14.8,
  colonLeft: 72.9,
  valueLeft: 74.0,
  valueWidth: 24.4,
  rows: [57.5, 64.0, 70.6, 76.6, 87.0],
}
const CARD_LABELS = ['Participant', 'Category', 'Chest Number', 'College', 'Item']
const CARD_FONT = 'Manrope, Inter, "Segoe UI", system-ui, sans-serif'
const CARD_INK = '#14141a'
const CARD_LABEL_INK = '#1b1b1f'

const cardPx = (value: number, of: 'width' | 'height') =>
  (of === 'width' ? CARD_W : CARD_H) * (value / 100)

function cardFont(weight: number, mm: number): string {
  return `${weight} ${Math.round(mm * CARD_MM * 100) / 100}px ${CARD_FONT}`
}

/** Break text into lines no wider than maxWidth, splitting words that cannot fit. */
function cardLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = String(text || '').split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let line = ''
  for (const word of words) {
    let rest = word
    while (ctx.measureText(rest).width > maxWidth && rest.length > 1) {
      let cut = rest.length
      while (cut > 1 && ctx.measureText(rest.slice(0, cut)).width > maxWidth) cut -= 1
      if (line) {
        lines.push(line)
        line = ''
      }
      lines.push(rest.slice(0, cut))
      rest = rest.slice(cut)
    }
    if (!rest) continue
    const test = line ? `${line} ${rest}` : rest
    if (line && ctx.measureText(test).width > maxWidth) {
      lines.push(line)
      line = rest
    } else {
      line = test
    }
  }
  if (line) lines.push(line)
  return lines.length ? lines : ['']
}

function cardRoundedBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  rx: number,
  ry: number
) {
  ctx.beginPath()
  ctx.moveTo(x + rx, y)
  ctx.lineTo(x + w - rx, y)
  ctx.ellipse(x + w - rx, y + ry, rx, ry, 0, -Math.PI / 2, 0)
  ctx.lineTo(x + w, y + h - ry)
  ctx.ellipse(x + w - rx, y + h - ry, rx, ry, 0, 0, Math.PI / 2)
  ctx.lineTo(x + rx, y + h)
  ctx.ellipse(x + rx, y + h - ry, rx, ry, 0, Math.PI / 2, Math.PI)
  ctx.lineTo(x, y + ry)
  ctx.ellipse(x + rx, y + ry, rx, ry, 0, Math.PI, Math.PI * 1.5)
  ctx.closePath()
}

/** The photo box on the back, filled the way object-fit: cover fills it. */
function drawCardPhoto(ctx: CanvasRenderingContext2D, photo: HTMLImageElement | null) {
  const x = cardPx(CARD_LAYOUT.photo.left, 'width')
  const y = cardPx(CARD_LAYOUT.photo.top, 'height')
  const w = cardPx(CARD_LAYOUT.photo.width, 'width')
  const h = cardPx(CARD_LAYOUT.photo.height, 'height')

  ctx.save()
  cardRoundedBox(ctx, x, y, w, h, w * 0.12, h * 0.1)
  ctx.clip()
  ctx.fillStyle = '#111111'
  ctx.fillRect(x, y, w, h)
  if (photo && photo.width && photo.height) {
    const scale = Math.max(w / photo.width, h / photo.height)
    const dw = photo.width * scale
    const dh = photo.height * scale
    ctx.drawImage(photo, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh)
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.5)'
    ctx.font = cardFont(600, 1.5)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('NO PHOTO', x + w / 2, y + h / 2)
  }
  ctx.restore()
}

/** One plain value row (Participant, Category, Chest Number): centred on its row. */
function drawCardValueRow(
  ctx: CanvasRenderingContext2D,
  rowIndex: number,
  text: string,
  mm: number,
  lineHeight: number
) {
  const size = mm * CARD_MM
  ctx.font = cardFont(500, mm)
  ctx.fillStyle = CARD_INK
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  const width = cardPx(CARD_LAYOUT.valueWidth, 'width')
  const lines = cardLines(ctx, text, width)
  const rowY = cardPx(CARD_LAYOUT.rows[rowIndex], 'height')
  const step = size * lineHeight
  const top = rowY - (lines.length * step) / 2
  lines.forEach((line, i) => ctx.fillText(line, cardPx(CARD_LAYOUT.valueLeft, 'width'), top + step * (i + 0.5)))
}

/** College: short name, a dot, then the full name, on as many lines as it needs. */
function drawCardCollege(ctx: CanvasRenderingContext2D, short: string, full: string) {
  const x0 = cardPx(CARD_LAYOUT.valueLeft, 'width')
  const width = cardPx(CARD_LAYOUT.valueWidth, 'width')
  const rowY = cardPx(CARD_LAYOUT.rows[3], 'height')
  const lineHeight = 1.9 * CARD_MM * 1.1
  const top = rowY - 1.2 * CARD_MM

  const tokens: { text: string; font: string; alpha: number }[] = []
  if (short) tokens.push({ text: short, font: cardFont(600, 1.9), alpha: 1 })
  if (short && full) tokens.push({ text: ' · ', font: cardFont(500, 1.6), alpha: 0.7 })
  if (full) tokens.push({ text: full, font: cardFont(500, 1.25), alpha: 1 })
  if (!tokens.length) return

  ctx.fillStyle = CARD_INK
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  let x = x0
  let line = 0
  for (const token of tokens) {
    ctx.font = token.font
    for (const piece of token.text.split(/(\s+)/).filter(Boolean)) {
      const pieceWidth = ctx.measureText(piece).width
      if (x > x0 && x + pieceWidth > x0 + width) {
        line += 1
        x = x0
        if (/^\s+$/.test(piece)) continue
      }
      ctx.globalAlpha = token.alpha
      ctx.fillText(piece, x, top + lineHeight * (line + 0.5))
      ctx.globalAlpha = 1
      x += pieceWidth
    }
  }
}

/** Item: every program on the card, shrinking with length and clipped to its band. */
function drawCardItems(ctx: CanvasRenderingContext2D, items: string) {
  const text = String(items || '')
  const mm = text.length > 90 ? 1.35 : text.length > 46 ? 1.7 : 2
  const lineHeight = text.length > 90 ? 1.03 : text.length > 46 ? 1.05 : 1.1
  const size = mm * CARD_MM
  const step = size * lineHeight
  const x = cardPx(CARD_LAYOUT.valueLeft, 'width')
  const width = cardPx(CARD_LAYOUT.valueWidth, 'width')
  const rowY = cardPx(CARD_LAYOUT.rows[4], 'height')
  const top = rowY - 1.6 * CARD_MM
  const maxHeight = 7.6 * CARD_MM

  ctx.save()
  ctx.beginPath()
  ctx.rect(x, top, width, maxHeight)
  ctx.clip()
  ctx.font = cardFont(500, mm)
  ctx.fillStyle = CARD_INK
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  cardLines(ctx, text, width).forEach((line, i) => ctx.fillText(line, x, top + step * (i + 0.5)))
  ctx.restore()
}

/**
 * The candidate's Gateway card as a PNG data URL, or null when the artwork cannot be
 * loaded — the caller then falls back to the older card.
 */
export async function generateGatewayIdCardDataUrl(payload: GatewayCardPayload): Promise<string | null> {
  const sheet = await loadImage(GATEWAY_CARD_SRC)
  if (!sheet) return null

  const canvas = document.createElement('canvas')
  canvas.width = CARD_W
  canvas.height = CARD_H
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  ctx.drawImage(sheet, 0, 0, CARD_W, CARD_H)

  drawCardPhoto(ctx, payload.photoUrl ? await loadImage(payload.photoUrl) : null)

  // The five printed labels and their colons, real text like the printed card.
  ctx.fillStyle = CARD_LABEL_INK
  ctx.font = cardFont(500, 2)
  ctx.textBaseline = 'middle'
  CARD_LABELS.forEach((label, i) => {
    const rowY = cardPx(CARD_LAYOUT.rows[i], 'height')
    ctx.textAlign = 'right'
    ctx.fillText(label, cardPx(CARD_LAYOUT.labelLeft + CARD_LAYOUT.labelWidth, 'width'), rowY)
    ctx.textAlign = 'left'
    ctx.fillText(':', cardPx(CARD_LAYOUT.colonLeft, 'width'), rowY)
  })

  drawCardValueRow(ctx, 0, payload.fullName, 2, 1.1)
  drawCardValueRow(ctx, 1, payload.category, 2, 1.1)
  drawCardValueRow(ctx, 2, payload.codeLetter, 2, 1.1)
  drawCardCollege(ctx, payload.collegeShort, payload.collegeName)
  drawCardItems(ctx, payload.items)

  // The card's own 1px border, so the PNG keeps the edge the printed card has.
  ctx.strokeStyle = '#000000'
  ctx.lineWidth = 4
  ctx.strokeRect(2, 2, CARD_W - 4, CARD_H - 4)

  return canvas.toDataURL('image/png')
}
