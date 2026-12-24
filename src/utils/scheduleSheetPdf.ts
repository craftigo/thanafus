// The printable schedule sheet: one A4 page per gateway day, in the shape of the
// printed Thanafus gateway schedule (two columns, four stage blocks, time chip then
// program, a lunch and prayer band in every stage, a title band, the fest logo).
//
// Plain PDF operators only, so it needs no library at build or run time. The logo
// arrives as a flattened JPEG data URL, because a JPEG can go straight into the
// file with no encoder here.

/** One colour per gateway, so each day prints in its own colour. Change a line here. */
export const GATEWAY_SHEET_COLORS: Record<string, { r: number; g: number; b: number }> = {
  'Gateway 1': { r: 0.957, g: 0.651, b: 0.161 }, // yellow
  'Gateway 2': { r: 0.243, g: 0.608, b: 0.310 }, // green
  'Gateway 3': { r: 0.22, g: 0.741, b: 0.973 }, // placeholder until his Gateway 3 colour is known
}

export interface SheetRow {
  start: string
  end: string
  title: string
  /** Junior | Senior | General, printed as (J) / (S) / (G). */
  group: 'Junior' | 'Senior' | 'General' | ''
  collegeCode: string
  chestLetters: string
}

export interface SheetStage {
  name: string
  /** Small right-hand note in the stage bar, e.g. "7 programs". */
  note: string
  /** Morning programs, then the lunch band, then the afternoon programs. */
  morning: SheetRow[]
  afternoon: SheetRow[]
}

export interface SheetInput {
  /** "Gateway 01" — the number is zero padded, as on the printed sheet. */
  gatewayTitle: string
  /** "Azhiyur", printed at the foot of the page. */
  place: string
  venue: string
  dateDay: string
  dateMonth: string
  weekday: string
  windowLabel: string
  accent: { r: number; g: number; b: number }
  stages: SheetStage[]
  programCount: number
  collegeCount: number
  unplacedCount: number
  /** Flattened logo as a data URL (image/jpeg). */
  logoJpeg?: string
  printedOn: string
}

const PAGE_WIDTH = 595.28
const PAGE_HEIGHT = 841.89
const MARGIN = 22
const GUTTER = 14
const COLUMN_WIDTH = (PAGE_WIDTH - MARGIN * 2 - GUTTER) / 2
const PAPER = { r: 0.984, g: 0.98, b: 0.965 }
const INK = { r: 0.051, g: 0.051, b: 0.051 }
const MUTED = { r: 0.357, g: 0.357, b: 0.329 }

type Rgb = { r: number; g: number; b: number }

const HELVETICA: Record<string, number> = {
  ' ': 278, '!': 278, '"': 355, '#': 556, '$': 556, '%': 889, '&': 667, "'": 191,
  '(': 333, ')': 333, '*': 389, '+': 584, ',': 278, '-': 333, '.': 278, '/': 278,
  '0': 556, '1': 556, '2': 556, '3': 556, '4': 556, '5': 556, '6': 556, '7': 556,
  '8': 556, '9': 556, ':': 278, ';': 278, '<': 584, '=': 584, '>': 584, '?': 556,
  '@': 1015, A: 667, B: 667, C: 722, D: 722, E: 667, F: 611, G: 778, H: 722,
  I: 278, J: 500, K: 667, L: 556, M: 833, N: 722, O: 778, P: 667, Q: 778, R: 722,
  S: 667, T: 611, U: 722, V: 667, W: 944, X: 667, Y: 667, Z: 611,
  a: 556, b: 556, c: 500, d: 556, e: 556, f: 278, g: 556, h: 556, i: 222, j: 222,
  k: 500, l: 222, m: 833, n: 556, o: 556, p: 556, q: 556, r: 333, s: 500, t: 278,
  u: 556, v: 500, w: 722, x: 500, y: 500, z: 500,
}
const HELVETICA_BOLD: Record<string, number> = {
  ...HELVETICA,
  A: 722, B: 722, C: 722, D: 722, E: 667, F: 611, G: 778, H: 722, I: 278, J: 556,
  K: 722, L: 611, M: 833, N: 722, O: 778, P: 667, Q: 778, R: 722, S: 667, T: 611,
  U: 722, V: 667, W: 944, X: 667, Y: 667, Z: 611, a: 556, b: 611, c: 556, d: 611,
  e: 556, f: 333, g: 611, h: 611, i: 278, j: 278, k: 556, l: 278, m: 889, n: 611,
  o: 611, p: 611, q: 611, r: 389, s: 556, t: 333, u: 611, v: 556, w: 778, x: 556,
  y: 556, z: 500, ' ': 278, '-': 333, '.': 278, ',': 278, '(': 333, ')': 333,
  ':': 333, '/': 278, '&': 722, "'": 238,
}

const clean = (value: string): string =>
  String(value ?? '')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u00b7/g, '-')
    .replace(/[^\x20-\x7E]/g, '?')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')

const textWidth = (text: string, size: number, bold = false): number => {
  const table = bold ? HELVETICA_BOLD : HELVETICA
  let units = 0
  for (const char of String(text ?? '')) units += table[char] ?? (bold ? 556 : 500)
  return (units / 1000) * size
}

const wrap = (text: string, width: number, size: number, bold = false, maxLines = 2): string[] => {
  const words = String(text ?? '').trim().split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let current = ''
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (!current || textWidth(candidate, size, bold) <= width) {
      current = candidate
      continue
    }
    lines.push(current)
    current = word
  }
  if (current) lines.push(current)
  if (lines.length <= maxLines) return lines
  const kept = lines.slice(0, maxLines)
  let last = kept[maxLines - 1]
  while (last.length > 4 && textWidth(`${last}...`, size, bold) > width) last = last.slice(0, -1)
  kept[maxLines - 1] = `${last.trimEnd()}...`
  return kept
}

const fill = (c: Rgb): string => `${c.r.toFixed(3)} ${c.g.toFixed(3)} ${c.b.toFixed(3)} rg`

const rect = (x: number, y: number, w: number, h: number, c: Rgb): string =>
  `q ${fill(c)} ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f Q`

const stroke = (x: number, y: number, w: number, h: number, c: Rgb, weight = 0.5): string =>
  `q ${weight.toFixed(2)} w ${c.r.toFixed(3)} ${c.g.toFixed(3)} ${c.b.toFixed(3)} RG ` +
  `${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S Q`

const line = (x1: number, y1: number, x2: number, y2: number, c: Rgb, weight = 0.5): string =>
  `q ${weight.toFixed(2)} w ${c.r.toFixed(3)} ${c.g.toFixed(3)} ${c.b.toFixed(3)} RG ` +
  `${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S Q`

const text = (value: string, x: number, y: number, size: number, c: Rgb, bold = false): string =>
  `BT ${fill(c)} ${bold ? '/F2' : '/F1'} ${size.toFixed(2)} Tf 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm (${clean(value)}) Tj ET`

const textRight = (value: string, right: number, y: number, size: number, c: Rgb, bold = false): string =>
  text(value, right - textWidth(clean(value), size, bold), y, size, c, bold)

interface Logo {
  data: Uint8Array
  width: number
  height: number
}

/** Read a flattened JPEG data URL into the bytes the PDF needs, plus its pixel size. */
const readLogo = (dataUrl: string): Logo | null => {
  const match = /^data:image\/jpeg;base64,(.+)$/.exec(dataUrl)
  if (!match) return null
  const binary = typeof atob === 'function' ? atob(match[1]) : ''
  if (!binary) return null
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  // The pixel size is read from the JPEG's start-of-frame marker.
  let width = 0
  let height = 0
  for (let i = 2; i + 9 < bytes.length; ) {
    if (bytes[i] !== 0xff) { i += 1; continue }
    const marker = bytes[i + 1]
    const length = (bytes[i + 2] << 8) | bytes[i + 3]
    if (marker >= 0xc0 && marker <= 0xc3) {
      height = (bytes[i + 5] << 8) | bytes[i + 6]
      width = (bytes[i + 7] << 8) | bytes[i + 8]
      break
    }
    i += 2 + length
  }
  if (!width || !height) return null
  return { data: bytes, width, height }
}

const TAG: Record<string, string> = { Junior: '(J)', Senior: '(S)', General: '(G)' }

const ROW_HEIGHT = 26
const LUNCH_HEIGHT = 20
const STAGE_HEAD = 20

/** One stage block: a dark header bar, then its rows, with the lunch band between them. */
const drawStage = (
  ops: string[],
  stage: SheetStage,
  x: number,
  top: number,
  width: number,
  input: SheetInput,
  rowHeight: number,
): number => {
  const accent = input.accent
  ops.push(rect(x, top - STAGE_HEAD, width, STAGE_HEAD, INK))
  ops.push(text(stage.name.toUpperCase(), x + 7, top - 13.5, 9, PAPER, true))
  ops.push(textRight(stage.note.toUpperCase(), x + width - 7, top - 13, 6, accent, true))
  let y = top - STAGE_HEAD

  const drawRow = (row: SheetRow) => {
    const chipW = 58
    const chipH = 12
    const mid = y - rowHeight / 2
    // A stronger time chip than the mockup's outline: solid accent, dark text.
    ops.push(rect(x + 6, mid - chipH / 2, chipW, chipH, accent))
    const chipText = `${row.start}-${row.end}`
    ops.push(text(chipText, x + 6 + (chipW - textWidth(clean(chipText), 6.4, true)) / 2, mid - 2.4, 6.4, INK, true))
    const titleX = x + 6 + chipW + 6
    const titleWidth = width - (titleX - x) - 8
    const tag = row.group ? ` ${TAG[row.group]}` : ''
    const titleLines = wrap(`${row.title}${tag}`, titleWidth, 8.2, true, 2)
    const firstY = titleLines.length > 1 ? mid + 2 : mid - 2.5
    titleLines.forEach((each, index) => {
      ops.push(text(each, titleX, firstY - index * 8.6, 8.2, INK, true))
    })
    const metaY = firstY - (titleLines.length - 1) * 8.6 - 8
    if (row.collegeCode || row.chestLetters) {
      const meta = [row.collegeCode, row.chestLetters].filter(Boolean).join('  ')
      ops.push(text(meta, titleX, metaY, 6, MUTED))
    }
    ops.push(line(x + 6, y - rowHeight + 3, x + width - 6, y - rowHeight + 3, { r: 0.86, g: 0.85, b: 0.82 }, 0.4))
    y -= rowHeight
  }

  stage.morning.forEach(drawRow)
  if (stage.afternoon.length > 0 || stage.morning.length > 0) {
    ops.push(rect(x, y - LUNCH_HEIGHT, width, LUNCH_HEIGHT, { r: 0.937, g: 0.933, b: 0.918 }))
    ops.push(line(x, y, x + width, y, accent, 1.2))
    ops.push(text('LUNCH AND PRAYER BREAK', x + 7, y - 13, 6.6, INK, true))
    ops.push(textRight('12:30 - 01:30 PM', x + width - 7, y - 13, 6.2, INK, true))
    ops.push(line(x, y - LUNCH_HEIGHT, x + width, y - LUNCH_HEIGHT, accent, 1.2))
    y -= LUNCH_HEIGHT
  }
  stage.afternoon.forEach(drawRow)

  ops.push(rect(x, y - 1, width, 1, { r: 0.86, g: 0.85, b: 0.82 }))
  return y
}

const stageHeight = (stage: SheetStage, rowHeight: number): number => {
  const rows = stage.morning.length + stage.afternoon.length
  const lunch = rows > 0 ? LUNCH_HEIGHT : 0
  return STAGE_HEAD + rows * rowHeight + lunch + 1
}

export function buildScheduleSheetPdf(input: SheetInput): Blob {
  const ops: string[] = []
  const accent = input.accent
  const contentWidth = PAGE_WIDTH - MARGIN * 2

  // Paper.
  ops.push(rect(0, 0, PAGE_WIDTH, PAGE_HEIGHT, PAPER))

  // Header: the real logo on the left, the date block on the right.
  const logo = input.logoJpeg ? readLogo(input.logoJpeg) : null
  let headerBottom = PAGE_HEIGHT - MARGIN
  if (logo) {
    const logoHeight = 34
    const logoWidth = (logo.width / logo.height) * logoHeight
    ops.push(`q ${logoWidth.toFixed(2)} 0 0 ${logoHeight.toFixed(2)} ${MARGIN.toFixed(2)} ${(headerBottom - logoHeight).toFixed(2)} cm /Logo Do Q`)
    headerBottom -= logoHeight
  } else {
    ops.push(text('THANAFUS 7.0', MARGIN, headerBottom - 20, 17, INK, true))
    headerBottom -= 26
  }
  ops.push(text('JAMIA DARUSSALAM INTER COLLEGE ARTS', MARGIN, headerBottom - 9, 6.6, MUTED, true))
  ops.push(text('Hifz Section', MARGIN, headerBottom - 17, 6.6, MUTED))
  headerBottom -= 24

  const rightEdge = PAGE_WIDTH - MARGIN
  ops.push(rect(rightEdge - 78, PAGE_HEIGHT - MARGIN - 46, 1.6, 46, accent))
  ops.push(textRight(input.dateMonth, rightEdge, PAGE_HEIGHT - MARGIN - 8, 7, INK, true))
  ops.push(textRight(input.dateDay, rightEdge, PAGE_HEIGHT - MARGIN - 26, 19, INK, true))
  ops.push(textRight(`${input.weekday}  ${input.windowLabel}`, rightEdge, PAGE_HEIGHT - MARGIN - 35, 6.4, MUTED))
  ops.push(textRight(input.venue.toUpperCase(), rightEdge, PAGE_HEIGHT - MARGIN - 44, 6.2, INK, true))

  // Title band in the gateway's own colour.
  const bandTop = headerBottom - 4
  ops.push(rect(MARGIN, bandTop - 26, contentWidth, 26, accent))
  ops.push(text(`${input.gatewayTitle} TIME SCHEDULE`.toUpperCase(), MARGIN + 8, bandTop - 17.5, 12, INK, true))
  ops.push(
    textRight(
      `${input.programCount} PROGRAMS - ${input.stages.length} STAGES - ${input.collegeCount} COLLEGES`,
      rightEdge - 8,
      bandTop - 16.5,
      6,
      INK,
      true,
    ),
  )

  // Body: two columns, each holding its stages one under the other.
  const bodyTop = bandTop - 34
  const bodyBottom = MARGIN + 52
  const perColumn = Math.ceil(input.stages.length / 2)
  const columns: SheetStage[][] = [input.stages.slice(0, perColumn), input.stages.slice(perColumn)]
  columns.forEach((stages, columnIndex) => {
    const x = MARGIN + columnIndex * (COLUMN_WIDTH + GUTTER)
    const gaps = Math.max(0, stages.length - 1) * 14
    const baseNeeded = stages.reduce((total, stage) => total + stageHeight(stage, ROW_HEIGHT), 0) + gaps
    const rowCount = stages.reduce((total, stage) => total + stage.morning.length + stage.afternoon.length, 0)
    const spare = Math.max(0, bodyTop - bodyBottom - baseNeeded)
    // Rows grow into the spare height so the four blocks fill the sheet, never past a readable limit.
    const rowHeight = ROW_HEIGHT + Math.min(14, rowCount > 0 ? spare / rowCount : 0)
    let y = bodyTop
    stages.forEach((stage) => {
      y = drawStage(ops, stage, x, y, COLUMN_WIDTH, input, rowHeight) - 14
    })
  })

  // Foot of the page: what the tags and codes mean, the place, and the CDIC line.
  const footTop = MARGIN + 30
  ops.push(line(MARGIN, footTop + 18, rightEdge, footTop + 18, { r: 0.86, g: 0.85, b: 0.82 }, 0.6))
  ops.push(text('(J) Junior  -  born 2015-2026', MARGIN, footTop + 10, 6, MUTED))
  ops.push(text('(S) Senior  -  born 2012-2014', MARGIN + 108, footTop + 10, 6, MUTED))
  ops.push(text('(G) General', MARGIN + 216, footTop + 10, 6, MUTED))
  ops.push(text('Code = college, then its chest letters', MARGIN + 280, footTop + 10, 6, MUTED))
  ops.push(text(input.place.toUpperCase(), MARGIN, footTop, 8, INK, true))
  if (input.unplacedCount > 0) {
    ops.push(text(`${input.unplacedCount} program${input.unplacedCount === 1 ? '' : 's'} not placed yet`, MARGIN + 120, footTop, 6, MUTED))
  }
  ops.push(textRight('CDIC 2024 2025 26 27', rightEdge, footTop, 7, INK, true))
  ops.push(textRight(`printed ${input.printedOn}`, rightEdge, footTop - 9, 5.6, MUTED))

  return assemble(ops, logo)
}

/** Wrap the page operators and the logo image into a one page PDF file. */
function assemble(ops: string[], logo: Logo | null): Blob {
  const objects: string[] = []
  const hasLogo = logo !== null
  const pageObj = 5
  const contentObj = 6
  const logoObj = 7

  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj')
  objects.push(`2 0 obj\n<< /Type /Pages /Kids [${pageObj} 0 R] /Count 1 >>\nendobj`)
  objects.push('3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj')
  objects.push('4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj')
  const xobject = hasLogo ? ` /XObject << /Logo ${logoObj} 0 R >>` : ''
  objects.push(
    `${pageObj} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH.toFixed(2)} ${PAGE_HEIGHT.toFixed(2)}] ` +
      `/Resources << /Font << /F1 3 0 R /F2 4 0 R >>${xobject} >> /Contents ${contentObj} 0 R >>\nendobj`,
  )

  let pdf = '%PDF-1.4\n'
  const offsets: number[] = []
  const push = (chunk: string) => {
    offsets.push(pdf.length)
    pdf += chunk
  }
  objects.forEach((obj) => push(`${obj}\n`))

  // The content stream.
  const content = ops.join('\n')
  push(`${contentObj} 0 obj\n<< /Length ${content.length} >>\nstream\n${content}\nendstream\nendobj\n`)

  // The logo image, straight from the JPEG bytes.
  if (logo) {
    offsets.push(pdf.length)
    pdf +=
      `${logoObj} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${logo.width} /Height ${logo.height} ` +
      `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${logo.data.length} >>\nstream\n`
    for (let i = 0; i < logo.data.length; i += 1) pdf += String.fromCharCode(logo.data[i])
    pdf += '\nendstream\nendobj\n'
  }

  const xrefStart = pdf.length
  pdf += `xref\n0 ${offsets.length + 1}\n0000000000 65535 f \n`
  offsets.forEach((offset) => {
    pdf += `${String(offset).padStart(10, '0')} 00000 n \n`
  })
  pdf += `trailer\n<< /Size ${offsets.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`

  const bytes = new Uint8Array(pdf.length)
  for (let i = 0; i < pdf.length; i += 1) bytes[i] = pdf.charCodeAt(i) & 0xff
  return new Blob([bytes], { type: 'application/pdf' })
}

export const downloadSheet = (blob: Blob, filename: string): void => {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
