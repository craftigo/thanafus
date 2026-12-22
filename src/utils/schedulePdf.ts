// Minimal, dependency-free PDF writer for the exports (schedule and entries).
// Text-only A4 pages in Helvetica, built with plain PDF operators so the app
// does not need a PDF library at build or run time.

export interface PdfLine {
  text: string
  size?: number
  bold?: boolean
  gap?: number
}

export interface PdfTableColumn {
  label: string
  /** Column width in points; the widths of a table should add up to the text width. */
  width: number
}

export interface PdfTableSection {
  heading: string
  /** Shown instead of the table when the section has no rows. */
  emptyNote?: string
  columns: PdfTableColumn[]
  rows: string[][]
}

export interface PdfTableDocument {
  title: string
  subtitle: string
  meta?: string
  sections: PdfTableSection[]
}

const PAGE_WIDTH = 595.28
const PAGE_HEIGHT = 841.89
const MARGIN = 48
const LINE_HEIGHT = 16
const MAX_LINES_PER_PAGE = 46

function escapeText(value: string): string {
  return String(value)
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u00b7\u2022]/g, '-')
    .replace(/[^\x20-\x7E\u0001]/g, '?')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/\u0001/g, '\\267')
}

/**
 * Rough Helvetica width: enough to keep a cell inside its column without
 * pulling in the full metrics table.
 */
/** Helvetica / Helvetica-Bold advance widths per character, in 1/1000 em, straight from
 *  the standard AFM tables. A flat "half the point size per character" guess is what let
 *  a long name run out of its column and over the next one. */
const HELVETICA_WIDTHS: Record<string, number> = {
  ' ': 278, '!': 278, '"': 355, '#': 556, '$': 556, '%': 889, '&': 667, "'": 191,
  '(': 333, ')': 333, '*': 389, '+': 584, ',': 278, '-': 333, '.': 278, '/': 278,
  '0': 556, '1': 556, '2': 556, '3': 556, '4': 556, '5': 556, '6': 556, '7': 556,
  '8': 556, '9': 556, ':': 278, ';': 278, '<': 584, '=': 584, '>': 584, '?': 556,
  '@': 1015, A: 667, B: 667, C: 722, D: 722, E: 667, F: 611, G: 778, H: 722,
  I: 278, J: 500, K: 667, L: 556, M: 833, N: 722, O: 778, P: 667, Q: 778, R: 722,
  S: 667, T: 611, U: 722, V: 667, W: 944, X: 667, Y: 667, Z: 611,
  '[': 278, '\\': 278, ']': 278, '^': 469, '_': 556, '`': 333,
  a: 556, b: 556, c: 500, d: 556, e: 556, f: 278, g: 556, h: 556, i: 222, j: 222,
  k: 500, l: 222, m: 833, n: 556, o: 556, p: 556, q: 556, r: 333, s: 500, t: 278,
  u: 556, v: 500, w: 722, x: 500, y: 500, z: 500,
  '{': 334, '|': 260, '}': 334, '~': 584,
}
const HELVETICA_BOLD_WIDTHS: Record<string, number> = {
  ...HELVETICA_WIDTHS,
  ' ': 278, '!': 333, '"': 474, '#': 556, '$': 556, '%': 889, '&': 722, "'": 238,
  '(': 333, ')': 333, '*': 389, '+': 584, ',': 278, '-': 333, '.': 278, '/': 278,
  ':': 333, ';': 333, '<': 584, '=': 584, '>': 584, '?': 611, '@': 975,
  A: 722, B: 722, C: 722, D: 722, E: 667, F: 611, G: 778, H: 722, I: 278, J: 556,
  K: 722, L: 611, M: 833, N: 722, O: 778, P: 667, Q: 778, R: 722, S: 667, T: 611,
  U: 722, V: 667, W: 944, X: 667, Y: 667, Z: 611,
  a: 556, b: 611, c: 556, d: 611, e: 556, f: 333, g: 611, h: 611, i: 278, j: 278,
  k: 556, l: 278, m: 889, n: 611, o: 611, p: 611, q: 611, r: 389, s: 556, t: 333,
  u: 611, v: 556, w: 778, x: 556, y: 556, z: 500,
}

/** How wide a string really is, in points, for the font and size it is drawn at. */
const textWidth = (text: string, size: number, bold = false): number => {
  const table = bold ? HELVETICA_BOLD_WIDTHS : HELVETICA_WIDTHS
  let units = 0
  for (const char of String(text ?? '')) {
    units += table[char] ?? (bold ? 556 : 500)
  }
  return (units / 1000) * size
}

/** Chop a string until it fits the width, keeping a trailing "...". */
const trimToWidth = (text: string, width: number, size: number): string => {
  if (textWidth(text, size) <= width) return text
  let cut = text
  while (cut.length > 3 && textWidth(`${cut}...`, size) > width) cut = cut.slice(0, -1)
  return `${cut.trimEnd()}...`
}

/**
 * Wrap a cell over as many lines as it needs (up to maxLines), so a long event
 * title shows in full instead of being cut off.
 */
const wrapCell = (text: string, width: number, size: number, maxLines = 3): string[] => {
  const clean = String(text ?? '').trim()
  if (!clean) return ['']
  const words = clean.split(/\s+/)
  const lines: string[] = []
  let current = ''
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (!current || textWidth(candidate, size) <= width) {
      current = candidate
      continue
    }
    lines.push(current)
    current = word
  }
  if (current) lines.push(current)

  const trimmed = lines.map((line) => (textWidth(line, size) <= width ? line : trimToWidth(line, width, size)))
  if (trimmed.length <= maxLines) return trimmed
  const kept = trimmed.slice(0, maxLines)
  kept[maxLines - 1] = trimToWidth(`${kept[maxLines - 1]} ...`, width, size)
  return kept
}

interface DocState {
  pages: string[][]
  ops: string[]
  y: number
}

const newDoc = (): DocState => ({ pages: [], ops: [], y: PAGE_HEIGHT - MARGIN })

const textOp = (text: string, x: number, y: number, size: number, bold = false): string =>
  `BT ${bold ? '/F2' : '/F1'} ${size} Tf 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm (${escapeText(text)}) Tj ET`

const ruleOp = (y: number, weight = 0.6, grey = 0.55): string =>
  `${weight.toFixed(2)} w ${grey.toFixed(2)} G ${MARGIN.toFixed(2)} ${y.toFixed(2)} m ` +
  `${(PAGE_WIDTH - MARGIN).toFixed(2)} ${y.toFixed(2)} l S 0 G`

/** Start a new page. An empty page is never pushed, so the file cannot end on a blank one. */
const breakPage = (doc: DocState): void => {
  if (doc.ops.length === 0) return
  doc.pages.push(doc.ops)
  doc.ops = []
  doc.y = PAGE_HEIGHT - MARGIN
}

const ensureSpace = (doc: DocState, height: number): void => {
  if (doc.y - height < MARGIN) breakPage(doc)
}

const addLine = (
  doc: DocState,
  text: string,
  options: { size?: number; bold?: boolean; gap?: number } = {},
): void => {
  const size = options.size ?? 11
  const gap = options.gap ?? 0
  ensureSpace(doc, LINE_HEIGHT + gap)
  doc.y -= gap
  doc.ops.push(textOp(text, MARGIN, doc.y, size, options.bold ?? false))
  doc.y -= LINE_HEIGHT
}

const TABLE_RULE_GREY = 0.55
const CELL_PADDING = 3

/** A vertical rule: the column separators that make the table read as a table. */
const vruleOp = (x: number, yTop: number, yBottom: number, weight = 0.4, grey = TABLE_RULE_GREY): string =>
  `${weight.toFixed(2)} w ${grey.toFixed(2)} G ${x.toFixed(2)} ${yTop.toFixed(2)} m ` +
  `${x.toFixed(2)} ${yBottom.toFixed(2)} l S 0 G`

const addTableSection = (doc: DocState, section: PdfTableSection): void => {
  // Keep a heading with at least its table header and one row, so a category
  // heading never sits alone at the bottom of a page.
  ensureSpace(doc, 18 + LINE_HEIGHT + 15 + 4 + 14)
  addLine(doc, section.heading, { size: 13, bold: true, gap: 18 })

  if (section.rows.length === 0) {
    addLine(doc, section.emptyNote ?? 'No entries in this category.', { size: 10, gap: 6 })
    return
  }

  const columnOffsets: number[] = []
  let runningX = MARGIN
  section.columns.forEach((column) => {
    columnOffsets.push(runningX)
    runningX += column.width
  })
  const tableRight = runningX

  const drawHeaderRow = (): void => {
    ensureSpace(doc, 24)
    const top = doc.y
    section.columns.forEach((column, index) => {
      const x = (columnOffsets[index] ?? MARGIN) + CELL_PADDING
      doc.ops.push(textOp(column.label.toUpperCase(), x, doc.y - 10, 8, true))
    })
    doc.y -= 15
    doc.ops.push(ruleOp(doc.y, 0.7, TABLE_RULE_GREY))
    columnOffsets.forEach((x) => doc.ops.push(vruleOp(x, top, doc.y)))
    doc.ops.push(vruleOp(tableRight, top, doc.y))
    doc.y -= 4
  }

  drawHeaderRow()

  section.rows.forEach((row) => {
    // Cells wrap onto extra lines when they need them, so nothing important is cut off
    // and no cell can run into the column beside it.
    const wrapped = row.map((cell, index) =>
      wrapCell(cell, (section.columns[index]?.width ?? 60) - CELL_PADDING * 2, 9, 5),
    )
    const lineCount = Math.max(1, ...wrapped.map((lines) => lines.length))
    const rowHeight = lineCount * 11 + 5
    if (doc.y - rowHeight < MARGIN) {
      breakPage(doc)
      drawHeaderRow()
    }
    const top = doc.y
    wrapped.forEach((lines, index) => {
      const x = columnOffsets[index]
      if (x === undefined) return
      lines.forEach((line, lineIndex) => {
        doc.ops.push(textOp(line, x + CELL_PADDING, doc.y - 10 - lineIndex * 11, 9))
      })
    })
    doc.y -= rowHeight
    doc.ops.push(ruleOp(doc.y, 0.4, TABLE_RULE_GREY))
    columnOffsets.forEach((x) => doc.ops.push(vruleOp(x, top, doc.y)))
    doc.ops.push(vruleOp(tableRight, top, doc.y))
  })
  doc.y -= 8
}

/** Build a PDF from the pages collected in a document state. */
function finalize(doc: DocState): Blob {
  breakPage(doc)
  const pages = doc.pages.filter((page) => page.length > 0)
  const pageCount = pages.length || 1

  // A page number on every page, so a printed stack can be put back in order.
  const footer = (pageNumber: number, total: number): string =>
    `BT /F1 8 Tf 0.45 g 1 0 0 1 ${(PAGE_WIDTH - MARGIN - 62).toFixed(2)} ${(MARGIN - 20).toFixed(2)} Tm ` +
    `(Page ${pageNumber} of ${total}) Tj ET 0 G`
  pages.forEach((ops, index) => ops.push(footer(index + 1, pageCount)))

  const objects: string[] = []
  const pageObjectNumbers: number[] = []
  let nextNumber = 5
  for (let i = 0; i < pageCount; i += 1) {
    pageObjectNumbers.push(nextNumber)
    nextNumber += 2
  }

  const pageObjects: string[][] = pages.map((ops, idx) => {
    const pageNumber = pageObjectNumbers[idx]
    const contentNumber = pageNumber + 1
    const page =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH.toFixed(2)} ${PAGE_HEIGHT.toFixed(2)}] ` +
      `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentNumber} 0 R >>`
    const content = ops.join('\n') || 'BT /F1 11 Tf 1 0 0 1 48 800 Tm () Tj ET'
    return [
      `${pageNumber} 0 obj\n${page}\nendobj`,
      `${contentNumber} 0 obj\n<< /Length ${content.length} >>\nstream\n${content}\nendstream\nendobj`,
    ]
  })

  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj')
  objects.push(
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjectNumbers.map((n) => `${n} 0 R`).join(' ')}] /Count ${pageCount} >>\nendobj`,
  )
  objects.push('3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj')
  objects.push(
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj',
  )
  pageObjects.forEach((pair) => pair.forEach((obj) => objects.push(obj)))

  let pdf = '%PDF-1.4\n'
  const offsets: number[] = []
  objects.forEach((obj) => {
    offsets.push(pdf.length)
    pdf += `${obj}\n`
  })
  const xrefStart = pdf.length
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  offsets.forEach((offset) => {
    pdf += `${String(offset).padStart(10, '0')} 00000 n \n`
  })
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`

  const bytes = new Uint8Array(pdf.length)
  for (let i = 0; i < pdf.length; i += 1) bytes[i] = pdf.charCodeAt(i) & 0xff
  return new Blob([bytes], { type: 'application/pdf' })
}

export function buildSchedulePdf(lines: PdfLine[]): Blob {
  const doc = newDoc()
  for (const line of lines) {
    addLine(doc, line.text, { size: line.size, bold: line.bold, gap: line.gap })
    if (doc.ops.length >= MAX_LINES_PER_PAGE) breakPage(doc)
  }
  return finalize(doc)
}

/** A headed document where each section is a real table, with the header row repeated per page. */
export function buildTablePdf(document: PdfTableDocument): Blob {
  const doc = newDoc()
  addLine(doc, document.title, { size: 15, bold: true })
  addLine(doc, document.subtitle, { size: 12, bold: true, gap: 4 })
  if (document.meta) addLine(doc, document.meta, { size: 9, gap: 2 })
  document.sections.forEach((section) => addTableSection(doc, section))
  return finalize(doc)
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
