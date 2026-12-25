// Printed forms for the festival desk: the tabulation sheet and the stage slip.
//
// Both are A4 portrait, ruled, and printed to be filled in by hand with a pen,
// so the rows are deliberately tall. Text and one image (the festival logo),
// written with plain PDF operators so the app needs no PDF library.

export interface PrintFormEntryRow {
  serial: number
  /** Kept in the data, but never printed: the desk writes L.NO by hand. */
  codeLetter: string
  chestNumbers: string
  judgeMarks: [string, string, string]
  total: string
  grade: string
  rank: string
  point: string
}

export interface PrintFormSlipRow {
  codeLetter: string
  chest: string
  name: string
  college: string
}

export interface PrintFormSheet {
  /** Gateway the sheet belongs to; ranks and points are awarded inside a gateway. */
  gateway: string
  /**
   * The stage this item runs on in that gateway, e.g. "Stage 03". A gateway runs
   * four stages, so a slip without the stage on it cannot be sent to the right desk.
   */
  stage?: string
  /** Section printed in the Session line, e.g. "Music Section". */
  section: string
  eventCode: string
  eventTitle: string
  rows: PrintFormEntryRow[]
  slipRows: PrintFormSlipRow[]
}

const PAGE_WIDTH = 595.28
const PAGE_HEIGHT = 841.89
const MARGIN = 30
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2

const INK: [number, number, number] = [0.055, 0.055, 0.07]

interface DocState {
  pages: string[][]
  ops: string[]
  y: number
  logo: PdfImage | null
}

export interface PdfImage {
  width: number
  height: number
  data: Uint8Array
}

const newDoc = (logo: PdfImage | null): DocState => ({
  pages: [],
  ops: [],
  y: PAGE_HEIGHT - MARGIN,
  logo,
})

/** WinAnsi keeps the em dash and the curly quotes, so keep them instead of "?". */
const escapeText = (value: string): string =>
  String(value)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/\u2014/g, '\\227')
    .replace(/\u2013/g, '\\226')
    .replace(/\u2018|\u2019/g, '\\221')
    .replace(/\u201C|\u201D/g, '\\222')
    .replace(/\u00b7/g, '\\267')
    .replace(/[^\x20-\x7E]/g, '?')

/** Rough Helvetica width, enough to keep text inside a cell. */
const textWidth = (text: string, size: number, bold = false): number =>
  text.length * size * (bold ? 0.56 : 0.5)

const trimToWidth = (text: string, width: number, size: number, bold = false): string => {
  if (textWidth(text, size, bold) <= width) return text
  let cut = text
  while (cut.length > 3 && textWidth(`${cut}...`, size, bold) > width) cut = cut.slice(0, -1)
  return `${cut.trimEnd()}...`
}

const wrapLines = (text: string, width: number, size: number, maxLines = 2): string[] => {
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
  if (lines.length <= maxLines) return lines
  const kept = lines.slice(0, maxLines)
  kept[maxLines - 1] = trimToWidth(`${kept[maxLines - 1]} ${lines.slice(maxLines - 1).join(' ')}`, width, size)
  return kept
}

const textOp = (text: string, x: number, y: number, size: number, bold = false): string =>
  `${INK[0].toFixed(3)} ${INK[1].toFixed(3)} ${INK[2].toFixed(3)} rg ` +
  `BT ${bold ? '/F2' : '/F1'} ${size} Tf 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm (${escapeText(text)}) Tj ET`

const fillOp = (x: number, y: number, w: number, h: number, colour: [number, number, number]): string =>
  `${colour[0].toFixed(3)} ${colour[1].toFixed(3)} ${colour[2].toFixed(3)} rg ${x.toFixed(2)} ${y.toFixed(
    2,
  )} ${w.toFixed(2)} ${h.toFixed(2)} re f`

const lineOp = (x1: number, y1: number, x2: number, y2: number, weight = 0.6, grey = 0.35): string =>
  `${weight.toFixed(2)} w ${grey.toFixed(2)} G ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(
    2,
  )} ${y2.toFixed(2)} l S 0 G`

const breakPage = (doc: DocState): void => {
  if (doc.ops.length === 0) return
  doc.pages.push(doc.ops)
  doc.ops = []
  doc.y = PAGE_HEIGHT - MARGIN
}

const ensureSpace = (doc: DocState, height: number): void => {
  if (doc.y - height < MARGIN) breakPage(doc)
}

const drawText = (doc: DocState, text: string, x: number, y: number, size: number, bold = false): void => {
  doc.ops.push(textOp(text, x, y, size, bold))
}

const drawCentered = (
  doc: DocState,
  text: string,
  x: number,
  width: number,
  y: number,
  size: number,
  bold = false,
): void => {
  const clean = trimToWidth(text, width - 4, size, bold)
  const offset = Math.max(0, (width - textWidth(clean, size, bold)) / 2)
  drawText(doc, clean, x + offset, y, size, bold)
}

/** The heading both forms share: the large crest, one festival line under it, then
 *  the form title and the session / item line. */
const drawHeading = (doc: DocState, title: string, session: string, item: string, stage?: string): void => {
  const top = doc.y
  const logoWidth = Math.min(CONTENT_WIDTH * 0.42, 210)
  const logoHeight = doc.logo ? (doc.logo.height / doc.logo.width) * logoWidth : 0
  if (doc.logo && logoHeight > 0) {
    const x = MARGIN + (CONTENT_WIDTH - logoWidth) / 2
    const y = top - logoHeight
    doc.ops.push(
      `q ${logoWidth.toFixed(2)} 0 0 ${logoHeight.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm /Im1 Do Q`,
    )
    doc.y = y - 12
  } else {
    doc.y = top - 8
  }

  drawCentered(
    doc,
    'Jamia Darussalam Inter Collegiate Arts Fest 2026-27',
    MARGIN,
    CONTENT_WIDTH,
    doc.y - 10,
    12,
    true,
  )
  doc.y -= 20
  doc.ops.push(lineOp(MARGIN, doc.y, MARGIN + CONTENT_WIDTH, doc.y, 1, 0.2))
  doc.y -= 18

  drawCentered(doc, title, MARGIN, CONTENT_WIDTH, doc.y, 12.5, true)
  doc.y -= 18

  // The stage line: one gateway runs four stages, and the slip has to name its own.
  if (stage) {
    drawCentered(doc, `Stage: ${stage}`, MARGIN, CONTENT_WIDTH, doc.y, 10.5, true)
    doc.y -= 15
  }

  const half = CONTENT_WIDTH / 2
  drawText(doc, `Session: ${session}`, MARGIN, doc.y, 9, true)
  drawText(doc, trimToWidth(`Item: ${item}`, half - 6, 9, true), MARGIN + half, doc.y, 9, true)
  doc.y -= 7
  doc.ops.push(lineOp(MARGIN, doc.y, MARGIN + CONTENT_WIDTH, doc.y, 0.8, 0.35))
  doc.y -= 10
}

interface Column {
  label: string[]
  width: number
  align?: 'left' | 'center'
}

const drawRow = (
  doc: DocState,
  columns: Column[],
  cells: string[],
  height: number,
  options: { bold?: boolean; size?: number } = {},
): void => {
  const size = options.size ?? 9
  const top = doc.y

  let x = MARGIN
  columns.forEach((column, index) => {
    const cell = cells[index] ?? ''
    if (column.align === 'center') {
      drawCentered(doc, cell, x, column.width, top - height / 2 - size / 3, size, options.bold)
    } else {
      drawText(
        doc,
        trimToWidth(cell, column.width - 6, size, options.bold),
        x + 3,
        top - height / 2 - size / 3,
        size,
        options.bold,
      )
    }
    doc.ops.push(lineOp(x, top, x, top - height, 0.5, 0.45))
    x += column.width
  })
  doc.ops.push(lineOp(x, top, x, top - height, 0.5, 0.45))
  doc.ops.push(lineOp(MARGIN, top, MARGIN + CONTENT_WIDTH, top, 0.5, 0.45))
  doc.ops.push(lineOp(MARGIN, top - height, MARGIN + CONTENT_WIDTH, top - height, 0.5, 0.45))
  doc.y -= height
}

/** A row whose cells can hold more than one line, so long college names wrap. */
const drawWrappedRow = (doc: DocState, columns: Column[], cells: string[][], height: number, size = 9): void => {
  const top = doc.y
  let x = MARGIN
  columns.forEach((column, index) => {
    const lines = cells[index] ?? ['']
    const lineHeight = 10.5
    const blockHeight = lines.length * lineHeight
    lines.forEach((line, lineIndex) => {
      const y = top - (height - blockHeight) / 2 - lineHeight * (lineIndex + 1) + 3
      if (column.align === 'center') {
        drawCentered(doc, line, x, column.width, y, size)
      } else {
        drawText(doc, trimToWidth(line, column.width - 6, size), x + 3, y, size)
      }
    })
    doc.ops.push(lineOp(x, top, x, top - height, 0.5, 0.45))
    x += column.width
  })
  doc.ops.push(lineOp(x, top, x, top - height, 0.5, 0.45))
  doc.ops.push(lineOp(MARGIN, top, MARGIN + CONTENT_WIDTH, top, 0.5, 0.45))
  doc.ops.push(lineOp(MARGIN, top - height, MARGIN + CONTENT_WIDTH, top - height, 0.5, 0.45))
  doc.y -= height
}

const TABULATION_COLUMNS: Column[] = [
  { label: ['S.NO'], width: 32, align: 'center' },
  { label: ['L.NO'], width: 32, align: 'center' },
  { label: ['CHEST', 'NO'], width: 66, align: 'center' },
  { label: ['1'], width: 36, align: 'center' },
  { label: ['2'], width: 36, align: 'center' },
  { label: ['3'], width: 36, align: 'center' },
  { label: ['TOTAL'], width: 46, align: 'center' },
  { label: ['GRADE'], width: 42, align: 'center' },
  { label: ['RANK'], width: 40, align: 'center' },
  { label: ['POINT'], width: 44, align: 'center' },
  { label: ['REMARKS'], width: CONTENT_WIDTH - 410 },
]

const SLIP_COLUMNS: Column[] = [
  { label: ['CODE', 'NUMBER'], width: 62, align: 'center' },
  { label: ['CHEST', 'NUMBER'], width: 74, align: 'center' },
  { label: ['NAME'], width: 116 },
  { label: ['COLLEGE'], width: 140 },
  { label: ['ABSENT /', 'PRESENT'], width: 74, align: 'center' },
  { label: ['REMARKS'], width: CONTENT_WIDTH - 466 },
]

const drawColumnHeader = (doc: DocState, columns: Column[], continuation: boolean, title: string): void => {
  const height = 26
  ensureSpace(doc, height + 40)
  if (continuation) {
    drawText(doc, `${title} (continued)`, MARGIN, doc.y - 9, 9, true)
    doc.y -= 14
  }
  const top = doc.y
  doc.ops.push(fillOp(MARGIN, top - height, CONTENT_WIDTH, height, [0.93, 0.93, 0.91]))
  let x = MARGIN
  columns.forEach((column) => {
    if (column.label.length > 1) {
      drawCentered(doc, column.label[0], x, column.width, top - 11, 7.5, true)
      drawCentered(doc, column.label[1], x, column.width, top - 20, 7.5, true)
    } else {
      drawCentered(doc, column.label[0], x, column.width, top - height / 2 - 3, 7.5, true)
    }
    doc.ops.push(lineOp(x, top, x, top - height, 0.5, 0.45))
    x += column.width
  })
  doc.ops.push(lineOp(x, top, x, top - height, 0.5, 0.45))
  doc.ops.push(lineOp(MARGIN, top, MARGIN + CONTENT_WIDTH, top, 0.5, 0.45))
  doc.ops.push(lineOp(MARGIN, top - height, MARGIN + CONTENT_WIDTH, top - height, 0.5, 0.45))
  doc.y -= height
}

/** The JUDGES box: three Name / Phone / Sign rows, then Date and the stage manager. */
const drawJudgesFooter = (doc: DocState): void => {
  const rowHeight = 22
  ensureSpace(doc, 14 + rowHeight * 3 + 30 + 10)
  doc.y -= 12

  drawText(doc, 'JUDGES', MARGIN, doc.y - 8, 8, true)
  doc.y -= 14

  const numWidth = 22
  const signWidth = 110
  const phoneWidth = 130
  const nameWidth = CONTENT_WIDTH - numWidth - phoneWidth - signWidth

  ;['1', '2', '3'].forEach((rowLabel) => {
    const top = doc.y
    drawCentered(doc, rowLabel, MARGIN, numWidth, top - rowHeight / 2 - 3, 8, true)
    drawText(doc, 'Name:', MARGIN + numWidth + 4, top - rowHeight / 2 - 3, 8)
    drawText(doc, 'Phone:', MARGIN + numWidth + nameWidth + 4, top - rowHeight / 2 - 3, 8)
    drawText(doc, 'Sign:', MARGIN + numWidth + nameWidth + phoneWidth + 4, top - rowHeight / 2 - 3, 8)

    doc.ops.push(lineOp(MARGIN, top, MARGIN + CONTENT_WIDTH, top, 0.5, 0.45))
    doc.ops.push(lineOp(MARGIN + numWidth, top, MARGIN + numWidth, top - rowHeight, 0.5, 0.45))
    doc.ops.push(
      lineOp(MARGIN + numWidth + nameWidth, top, MARGIN + numWidth + nameWidth, top - rowHeight, 0.5, 0.45),
    )
    doc.ops.push(
      lineOp(
        MARGIN + numWidth + nameWidth + phoneWidth,
        top,
        MARGIN + numWidth + nameWidth + phoneWidth,
        top - rowHeight,
        0.5,
        0.45,
      ),
    )
    doc.y -= rowHeight
  })

  const dateWidth = CONTENT_WIDTH * 0.34
  const top = doc.y
  drawText(doc, 'Date', MARGIN + 4, top - 18, 8)
  drawText(doc, 'Name & Signature of Stage Manager', MARGIN + dateWidth + 4, top - 18, 8)
  doc.ops.push(lineOp(MARGIN, top, MARGIN + CONTENT_WIDTH, top, 0.5, 0.45))
  doc.ops.push(lineOp(MARGIN, top - 30, MARGIN + CONTENT_WIDTH, top - 30, 0.5, 0.45))
  doc.ops.push(lineOp(MARGIN + dateWidth, top, MARGIN + dateWidth, top - 30, 0.5, 0.45))
  doc.ops.push(lineOp(MARGIN, top, MARGIN, top - 30, 0.5, 0.45))
  doc.ops.push(lineOp(MARGIN + CONTENT_WIDTH, top, MARGIN + CONTENT_WIDTH, top - 30, 0.5, 0.45))
  doc.y -= 30
}

const drawStageControllerFooter = (doc: DocState): void => {
  const height = 34
  ensureSpace(doc, height + 10)
  doc.y -= 14
  const top = doc.y
  drawText(doc, 'Stage Controller Name & Sign', MARGIN + 4, top - 20, 8)
  doc.ops.push(lineOp(MARGIN, top, MARGIN + CONTENT_WIDTH, top, 0.5, 0.45))
  doc.ops.push(lineOp(MARGIN, top - height, MARGIN + CONTENT_WIDTH, top - height, 0.5, 0.45))
  doc.ops.push(lineOp(MARGIN, top, MARGIN, top - height, 0.5, 0.45))
  doc.ops.push(lineOp(MARGIN + CONTENT_WIDTH, top, MARGIN + CONTENT_WIDTH, top - height, 0.5, 0.45))
  doc.y -= height
}

const ROW_HEIGHT_TABULATION = 31
const ROW_HEIGHT_SLIP = 33

/** The form title carries the gateway the sheet belongs to, e.g. "GATEWAY 3". */
const gatewayTitle = (gateway: string): string =>
  String(gateway ?? '')
    .split('\u00b7')[0]
    .trim()
    .toUpperCase()

const drawTabulationSheet = (doc: DocState, sheet: PrintFormSheet): void => {
  breakPage(doc)
  drawHeading(doc, `TABULATION SHEET - ${gatewayTitle(sheet.gateway)}`, sheet.section, sheet.eventTitle, sheet.stage)

  const title = `Tabulation - ${sheet.eventCode}`
  drawColumnHeader(doc, TABULATION_COLUMNS, false, title)

  sheet.rows.forEach((row) => {
    if (doc.y - ROW_HEIGHT_TABULATION < MARGIN + 140) {
      breakPage(doc)
      drawColumnHeader(doc, TABULATION_COLUMNS, true, title)
    }
    drawRow(
      doc,
      TABULATION_COLUMNS,
      [
        String(row.serial),
        // L.NO is left blank on purpose: the person handing the sheet out writes it.
        '',
        row.chestNumbers,
        row.judgeMarks[0],
        row.judgeMarks[1],
        row.judgeMarks[2],
        row.total,
        row.grade,
        row.rank,
        row.point,
        '',
      ],
      ROW_HEIGHT_TABULATION,
    )
  })

  if (sheet.rows.length === 0) {
    drawRow(
      doc,
      TABULATION_COLUMNS,
      ['', '', 'No entries for this item yet', '', '', '', '', '', '', '', ''],
      ROW_HEIGHT_TABULATION,
    )
  }

  // Fill the sheet with blank ruled rows: this is printed and written on by hand.
  let blankRows = sheet.rows.length
  while (blankRows < 14 && doc.y - ROW_HEIGHT_TABULATION > MARGIN + 150) {
    drawRow(doc, TABULATION_COLUMNS, ['', '', '', '', '', '', '', '', '', '', ''], ROW_HEIGHT_TABULATION)
    blankRows += 1
  }

  drawJudgesFooter(doc)
}

const drawStageSlip = (doc: DocState, sheet: PrintFormSheet): void => {
  breakPage(doc)
  drawHeading(doc, `STAGE SLIP - ${gatewayTitle(sheet.gateway)}`, sheet.section, sheet.eventTitle, sheet.stage)

  const title = `Stage slip - ${sheet.eventCode}`
  drawColumnHeader(doc, SLIP_COLUMNS, false, title)

  sheet.slipRows.forEach((row) => {
    if (doc.y - (ROW_HEIGHT_SLIP + 12) < MARGIN + 70) {
      breakPage(doc)
      drawColumnHeader(doc, SLIP_COLUMNS, true, title)
    }
    const nameLines = wrapLines(row.name, SLIP_COLUMNS[2].width - 6, 9, 2)
    const collegeLines = wrapLines(row.college, SLIP_COLUMNS[3].width - 6, 9, 2)
    const lines = Math.max(1, nameLines.length, collegeLines.length)
    const height = Math.max(ROW_HEIGHT_SLIP, lines * 10.5 + 12)
    drawWrappedRow(
      doc,
      SLIP_COLUMNS,
      // The code number column is left blank on purpose, to be written by hand.
      [[''], [row.chest], nameLines, collegeLines, [''], ['']],
      height,
    )
  })

  if (sheet.slipRows.length === 0) {
    drawRow(doc, SLIP_COLUMNS, ['', '', 'No entries for this item yet', '', '', ''], ROW_HEIGHT_SLIP)
  }

  let blankSlipRows = sheet.slipRows.length
  while (blankSlipRows < 12 && doc.y - ROW_HEIGHT_SLIP > MARGIN + 80) {
    drawRow(doc, SLIP_COLUMNS, ['', '', '', '', '', ''], ROW_HEIGHT_SLIP)
    blankSlipRows += 1
  }

  drawStageControllerFooter(doc)
}

const asciiBytes = (text: string): Uint8Array => {
  const out = new Uint8Array(text.length)
  for (let i = 0; i < text.length; i += 1) out[i] = text.charCodeAt(i) & 0xff
  return out
}

const inflateBytes = async (data: Uint8Array): Promise<Uint8Array> => {
  const buffer = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer
  const stream = new Blob([buffer]).stream().pipeThrough(new DecompressionStream('deflate'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

const deflateBytes = async (data: Uint8Array): Promise<Uint8Array> => {
  const buffer = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer
  const stream = new Blob([buffer]).stream().pipeThrough(new CompressionStream('deflate'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

/**
 * Read the festival logo straight out of public/ and turn it into PDF image
 * bytes: PNG in, flat RGB (composited on white) out, recompressed as Flate.
 */
export async function loadLogo(): Promise<PdfImage | null> {
  try {
    const base = import.meta.env.BASE_URL ?? '/'
    // The crest he sent for the printed forms; the older site lockup is the fallback.
    let response = await fetch(`${base}thanafus-crest.png`)
    if (!response.ok) response = await fetch(`${base}thanafus-logo.png`)
    if (!response.ok) return null
    const png = new Uint8Array(await response.arrayBuffer())
    const signature = [137, 80, 78, 71, 13, 10, 26, 10]
    if (!signature.every((byte, index) => png[index] === byte)) return null

    let offset = 8
    let width = 0
    let height = 0
    let bitDepth = 0
    let colorType = 0
    let interlace = 0
    const idat: Uint8Array[] = []

    while (offset < png.length) {
      const length = (png[offset] << 24) | (png[offset + 1] << 16) | (png[offset + 2] << 8) | png[offset + 3]
      const type = String.fromCharCode(png[offset + 4], png[offset + 5], png[offset + 6], png[offset + 7])
      const data = png.subarray(offset + 8, offset + 8 + length)
      if (type === 'IHDR') {
        width = (data[0] << 24) | (data[1] << 16) | (data[2] << 8) | data[3]
        height = (data[4] << 24) | (data[5] << 16) | (data[6] << 8) | data[7]
        bitDepth = data[8]
        colorType = data[9]
        interlace = data[12]
      } else if (type === 'IDAT') {
        idat.push(data)
      } else if (type === 'IEND') {
        break
      }
      offset += 12 + length
    }

    if (!width || !height || bitDepth !== 8 || interlace !== 0 || (colorType !== 6 && colorType !== 2)) {
      return null
    }

    const merged = new Uint8Array(idat.reduce((sum, chunk) => sum + chunk.length, 0))
    let cursor = 0
    idat.forEach((chunk) => {
      merged.set(chunk, cursor)
      cursor += chunk.length
    })

    const raw = await inflateBytes(merged)
    const channels = colorType === 6 ? 4 : 3
    const stride = width * channels
    const pixels = new Uint8Array(height * stride)
    let source = 0
    for (let y = 0; y < height; y += 1) {
      const filter = raw[source]
      source += 1
      const rowStart = y * stride
      for (let x = 0; x < stride; x += 1) {
        const value = raw[source + x]
        const left = x >= channels ? pixels[rowStart + x - channels] : 0
        const up = y > 0 ? pixels[rowStart - stride + x] : 0
        const upLeft = y > 0 && x >= channels ? pixels[rowStart - stride + x - channels] : 0
        let restored = value
        if (filter === 1) restored = value + left
        else if (filter === 2) restored = value + up
        else if (filter === 3) restored = value + ((left + up) >> 1)
        else if (filter === 4) {
          const p = left + up - upLeft
          const pa = Math.abs(p - left)
          const pb = Math.abs(p - up)
          const pc = Math.abs(p - upLeft)
          const predictor = pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft
          restored = value + predictor
        }
        pixels[rowStart + x] = restored & 0xff
      }
      source += stride
    }

    // Flatten onto white: the printed sheet is paper, not a screen.
    const rgb = new Uint8Array(width * height * 3)
    for (let i = 0; i < width * height; i += 1) {
      const r = pixels[i * channels]
      const g = pixels[i * channels + 1]
      const b = pixels[i * channels + 2]
      const alpha = channels === 4 ? pixels[i * channels + 3] / 255 : 1
      rgb[i * 3] = Math.round(r * alpha + 255 * (1 - alpha))
      rgb[i * 3 + 1] = Math.round(g * alpha + 255 * (1 - alpha))
      rgb[i * 3 + 2] = Math.round(b * alpha + 255 * (1 - alpha))
    }

    return { width, height, data: await deflateBytes(rgb) }
  } catch {
    return null
  }
}

/** Assemble pages and the optional logo into PDF bytes. */
function assemblePdf(pages: string[][], logo: PdfImage | null): Blob {
  const pageCount = Math.max(1, pages.length)
  const pageObjectNumber = (index: number) => 5 + index * 2
  const contentObjectNumber = (index: number) => 5 + index * 2 + 1
  const imageObjectNumber = 5 + pageCount * 2

  const chunks: Uint8Array[] = []
  let total = 0
  const push = (bytes: Uint8Array) => {
    chunks.push(bytes)
    total += bytes.length
  }
  const pushText = (text: string) => push(asciiBytes(text))

  const offsets: number[] = []
  const beginObject = (number: number) => {
    offsets[number] = total
  }

  pushText('%PDF-1.4\n')

  beginObject(1)
  pushText('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n')

  beginObject(2)
  pushText(
    `2 0 obj\n<< /Type /Pages /Kids [${Array.from({ length: pageCount }, (_, i) =>
      `${pageObjectNumber(i)} 0 R`,
    ).join(' ')}] /Count ${pageCount} >>\nendobj\n`,
  )

  beginObject(3)
  pushText('3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n')

  beginObject(4)
  pushText(
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n',
  )

  for (let i = 0; i < pageCount; i += 1) {
    const ops = pages[i] ?? []
    const content = ops.join('\n') || 'BT /F1 11 Tf 1 0 0 1 30 800 Tm () Tj ET'
    const resources = logo
      ? `/Font << /F1 3 0 R /F2 4 0 R >> /XObject << /Im1 ${imageObjectNumber} 0 R >>`
      : '/Font << /F1 3 0 R /F2 4 0 R >>'

    beginObject(pageObjectNumber(i))
    pushText(
      `${pageObjectNumber(i)} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH.toFixed(
        2,
      )} ${PAGE_HEIGHT.toFixed(2)}] /Resources << ${resources} >> /Contents ${contentObjectNumber(i)} 0 R >>\nendobj\n`,
    )

    beginObject(contentObjectNumber(i))
    pushText(`${contentObjectNumber(i)} 0 obj\n<< /Length ${content.length} >>\nstream\n${content}\nendstream\nendobj\n`)
  }

  if (logo) {
    beginObject(imageObjectNumber)
    pushText(
      `${imageObjectNumber} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${logo.width} /Height ${
        logo.height
      } /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /Length ${logo.data.length} >>\nstream\n`,
    )
    push(logo.data)
    pushText('\nendstream\nendobj\n')
  }

  const objectCount = logo ? imageObjectNumber : imageObjectNumber - 1
  const xrefStart = total
  let xref = `xref\n0 ${objectCount + 1}\n0000000000 65535 f \n`
  for (let number = 1; number <= objectCount; number += 1) {
    xref += `${String(offsets[number] ?? 0).padStart(10, '0')} 00000 n \n`
  }
  xref += `trailer\n<< /Size ${objectCount + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`
  pushText(xref)

  const bytes = new Uint8Array(total)
  let cursor = 0
  chunks.forEach((chunk) => {
    bytes.set(chunk, cursor)
    cursor += chunk.length
  })
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
  return new Blob([buffer], { type: 'application/pdf' })
}

/** Build the PDF: one tabulation sheet then one stage slip per sheet, each on its own page. */
export async function buildPrintFormsPdf(sheets: PrintFormSheet[], meta: string): Promise<Blob> {
  const logo = await loadLogo()
  const doc = newDoc(logo)

  void meta
  // Gateway by gateway, and inside a gateway stage by stage, so the pack comes off
  // the printer in the order the desks need it: Stage 01's forms, then Stage 02's.
  const ordered = sheets
    .map((sheet, index) => ({ sheet, index }))
    .sort((a, b) => {
      const gateway = a.sheet.gateway.localeCompare(b.sheet.gateway)
      if (gateway !== 0) return gateway
      const stage = String(a.sheet.stage ?? '').localeCompare(String(b.sheet.stage ?? ''), undefined, { numeric: true })
      if (stage !== 0) return stage
      return a.index - b.index
    })
    .map((each) => each.sheet)
  ordered.forEach((sheet) => {
    drawTabulationSheet(doc, sheet)
    drawStageSlip(doc, sheet)
  })

  breakPage(doc)
  return assemblePdf(doc.pages, logo)
}
