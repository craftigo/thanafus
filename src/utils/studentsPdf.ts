// The college leader's student list, as a printed document.
//
// One block per student: who they are, then the programs they are entered in with
// the entry code, the entry's status and the score where one exists. A4 portrait,
// ruled, in the same house style as the other printed forms: a gold rule under the
// masthead, grey label rows, and a repeated running header with page numbers so a
// printed stack can be put back in order. Written with plain PDF operators so the
// app still needs no PDF library.

import { loadLogo, type PdfImage } from '@/utils/printFormsPdf'

export interface StudentsPdfProgram {
  /** The item's own code, e.g. TF-03. */
  code: string
  title: string
  /** The entry's code letter, e.g. T11 or HFZ001. */
  entryCode: string
  type: 'Individual' | 'Group'
  status: string
  /** "93 · A · 1st", or empty when the entry has no score yet. */
  score: string
}

export interface StudentsPdfStudent {
  fullName: string
  chestNumber: string
  codeLetter: string
  category: string
  dob: string
  programs: StudentsPdfProgram[]
}

export interface StudentsPdfInput {
  collegeName: string
  collegeCode: string
  generatedAt: Date
  students: StudentsPdfStudent[]
}

const PAGE_WIDTH = 595.28
const PAGE_HEIGHT = 841.89
const MARGIN = 44
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2

const INK: [number, number, number] = [0.055, 0.055, 0.07]
const GOLD: [number, number, number] = [0.957, 0.651, 0.161]
const GREY_LABEL = 0.42
const GREY_LINE = 0.62
const HAIRLINE = 0.82

interface DocState {
  pages: string[][]
  ops: string[]
  y: number
  /** Held so a page started mid-document can draw the running header itself. */
  input: StudentsPdfInput | null
  /** The festival crest, when public/ had one to read. */
  logo: PdfImage | null
}

const newDoc = (input: StudentsPdfInput | null, logo: PdfImage | null): DocState => ({
  pages: [],
  ops: [],
  y: PAGE_HEIGHT - MARGIN,
  input,
  logo,
})

/** Place the crest; /Im1 is the one image the document carries. */
const imageOp = (x: number, y: number, width: number, height: number): string =>
  `q ${width.toFixed(2)} 0 0 ${height.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm /Im1 Do Q`

/** WinAnsi keeps the en dash, the middle dot and the curly quotes. */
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

/** Rough Helvetica width: enough to keep a cell inside its column. */
const textWidth = (text: string, size: number, bold = false): number =>
  text.length * size * (bold ? 0.56 : 0.5)

const trimToWidth = (text: string, width: number, size: number, bold = false): string => {
  if (textWidth(text, size, bold) <= width) return text
  let cut = text
  while (cut.length > 3 && textWidth(`${cut}...`, size, bold) > width) cut = cut.slice(0, -1)
  return `${cut.trimEnd()}...`
}

/** Wrap a cell over as many lines as it needs, so a long program title is never cut in half. */
const wrapLines = (text: string, width: number, size: number, maxLines = 2, bold = false): string[] => {
  const clean = String(text ?? '').trim()
  if (!clean) return ['']
  const words = clean.split(/\s+/)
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
  const trimmed = lines.map((line) => (textWidth(line, size, bold) <= width ? line : trimToWidth(line, width, size, bold)))
  if (trimmed.length <= maxLines) return trimmed
  const kept = trimmed.slice(0, maxLines)
  kept[maxLines - 1] = trimToWidth(`${kept[maxLines - 1]} ...`, width, size, bold)
  return kept
}

const textOp = (text: string, x: number, y: number, size: number, bold = false): string =>
  `${INK[0].toFixed(3)} ${INK[1].toFixed(3)} ${INK[2].toFixed(3)} rg ` +
  `BT ${bold ? '/F2' : '/F1'} ${size} Tf 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm (${escapeText(text)}) Tj ET`

const mutedOp = (text: string, x: number, y: number, size: number, bold = false): string =>
  `${GREY_LABEL.toFixed(3)} g BT ${bold ? '/F2' : '/F1'} ${size} Tf 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(
    2,
  )} Tm (${escapeText(text)}) Tj ET 0 g`

const goldOp = (text: string, x: number, y: number, size: number, bold = true): string =>
  `${GOLD[0].toFixed(3)} ${GOLD[1].toFixed(3)} ${GOLD[2].toFixed(3)} rg ` +
  `BT ${bold ? '/F2' : '/F1'} ${size} Tf 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm (${escapeText(text)}) Tj ET`

const fillOp = (x: number, y: number, w: number, h: number, colour: [number, number, number]): string =>
  `${colour[0].toFixed(3)} ${colour[1].toFixed(3)} ${colour[2].toFixed(3)} rg ${x.toFixed(2)} ${y.toFixed(
    2,
  )} ${w.toFixed(2)} ${h.toFixed(2)} re f`

const lineOp = (x1: number, y1: number, x2: number, y2: number, weight = 0.6, grey = GREY_LINE): string =>
  `${weight.toFixed(2)} w ${grey.toFixed(2)} G ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(
    2,
  )} ${y2.toFixed(2)} l S 0 G`

const breakPage = (doc: DocState): void => {
  if (doc.ops.length === 0) return
  doc.pages.push(doc.ops)
  doc.ops = []
  doc.y = PAGE_HEIGHT - MARGIN
  if (doc.input) drawRunningHeader(doc, doc.input)
}

const ensureSpace = (doc: DocState, height: number): void => {
  if (doc.y - height < MARGIN + 24) breakPage(doc)
}

const drawText = (doc: DocState, text: string, x: number, y: number, size: number, bold = false): void => {
  doc.ops.push(textOp(text, x, y, size, bold))
}

const drawMuted = (doc: DocState, text: string, x: number, y: number, size: number, bold = false): void => {
  doc.ops.push(mutedOp(text, x, y, size, bold))
}

const drawRight = (
  doc: DocState,
  text: string,
  right: number,
  y: number,
  size: number,
  options: { bold?: boolean; muted?: boolean } = {},
): void => {
  const bold = options.bold ?? false
  const clean = trimToWidth(text, CONTENT_WIDTH / 2, size, bold)
  const x = right - textWidth(clean, size, bold)
  if (options.muted) drawMuted(doc, clean, x, y, size, bold)
  else drawText(doc, clean, x, y, size, bold)
}

const formatDate = (date: Date): string =>
  date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

const PROGRAM_COLUMNS: Array<{ label: string; width: number; align?: 'center' }> = [
  { label: 'PROGRAM', width: 232 },
  { label: 'ENTRY CODE', width: 62, align: 'center' },
  { label: 'TYPE', width: 62, align: 'center' },
  { label: 'STATUS', width: 58, align: 'center' },
  { label: 'SCORE', width: CONTENT_WIDTH - 414, align: 'center' },
]

const DETAIL_COLUMNS: Array<{ label: string; width: number }> = [
  { label: 'CHEST NUMBER', width: 108 },
  { label: 'CODE LETTER', width: 108 },
  { label: 'CATEGORY', width: 100 },
  { label: 'DATE OF BIRTH', width: CONTENT_WIDTH - 316 },
]

/** The slim header that repeats at the top of every page. */
const drawRunningHeader = (doc: DocState, input: StudentsPdfInput): void => {
  const top = PAGE_HEIGHT - MARGIN
  doc.ops.push(fillOp(MARGIN, top + 6, CONTENT_WIDTH, 2.5, GOLD))
  drawMuted(doc, 'THANAFUS 7.0  ·  Inter-College Art Fest 2026-27', MARGIN, top - 8, 8)
  drawRight(doc, `Student list  ·  ${input.collegeCode}`, MARGIN + CONTENT_WIDTH, top - 8, 8, { muted: true })
  doc.ops.push(lineOp(MARGIN, top - 19, MARGIN + CONTENT_WIDTH, top - 19, 0.5, HAIRLINE))
  doc.y = top - 34
}

/** The masthead, printed once at the top of the first page. */
const drawMasthead = (doc: DocState, input: StudentsPdfInput, programCount: number, scoredCount: number): void => {
  const top = PAGE_HEIGHT - MARGIN
  doc.ops.push(fillOp(MARGIN, top + 6, CONTENT_WIDTH, 2.5, GOLD))
  doc.y = top - 4

  // The crest sits left of the masthead, the way it heads the tabulation sheet and
  // the stage slip, so the printed set reads as one family.
  let titleX = MARGIN
  let mastheadDrop = 42
  if (doc.logo && doc.logo.width > 0) {
    const crestHeight = 52
    const crestWidth = (doc.logo.width / doc.logo.height) * crestHeight
    doc.ops.push(imageOp(MARGIN, doc.y - 4 - crestHeight, crestWidth, crestHeight))
    titleX = MARGIN + crestWidth + 16
    mastheadDrop = Math.max(42, crestHeight + 10)
  }

  drawText(doc, 'THANAFUS 7.0', titleX, doc.y - 16, 21, true)
  drawMuted(doc, 'Inter-College Art Fest 2026-27', titleX, doc.y - 30, 9.5)
  doc.ops.push(goldOp('STUDENT LIST', MARGIN + CONTENT_WIDTH - textWidth('STUDENT LIST', 9, true), doc.y - 16, 9, true))
  drawRight(doc, `${input.collegeCode}  ·  College Leader panel`, MARGIN + CONTENT_WIDTH, doc.y - 30, 8.5, {
    muted: true,
  })
  doc.y -= mastheadDrop
  doc.ops.push(lineOp(MARGIN, doc.y, MARGIN + CONTENT_WIDTH, doc.y, 1, 0.2))
  doc.y -= 20

  drawText(doc, trimToWidth(input.collegeName, CONTENT_WIDTH, 13, true), MARGIN, doc.y, 13, true)
  doc.y -= 15
  const studentWord = input.students.length === 1 ? 'student' : 'students'
  // A group entry is listed under every student on it, so this counts listings.
  const programWord = programCount === 1 ? 'program listing' : 'program listings'
  drawMuted(
    doc,
    `Generated ${formatDate(input.generatedAt)}  ·  ${input.students.length} ${studentWord}  ·  ${programCount} ${programWord}  ·  ${scoredCount} scored`,
    MARGIN,
    doc.y,
    9,
  )
  doc.y -= 12
  doc.ops.push(lineOp(MARGIN, doc.y, MARGIN + CONTENT_WIDTH, doc.y, 0.8, 0.3))
  doc.y -= 16
}

/** Chest / code / category / DOB, as four aligned label-over-value columns. */
const drawDetails = (doc: DocState, student: StudentsPdfStudent): void => {
  const top = doc.y
  let x = MARGIN
  const values = [
    student.chestNumber || '—',
    student.codeLetter || 'No code yet',
    student.category,
    student.dob || '—',
  ]
  DETAIL_COLUMNS.forEach((column, index) => {
    drawMuted(doc, column.label, x, top - 8, 6.6, true)
    const value = values[index] ?? ''
    if (index === 1 && !student.codeLetter) drawMuted(doc, value, x, top - 19, 9)
    else drawText(doc, trimToWidth(value, column.width - 6, 9, true), x, top - 19, 9, true)
    x += column.width
  })
  doc.y = top - 26
}

const drawProgramHeaderRow = (doc: DocState): void => {
  const height = 16
  ensureSpace(doc, height + 24)
  const top = doc.y
  doc.ops.push(fillOp(MARGIN, top - height, CONTENT_WIDTH, height, [0.93, 0.93, 0.91]))
  let x = MARGIN
  PROGRAM_COLUMNS.forEach((column) => {
    if (column.align === 'center') {
      const label = column.label
      const offset = Math.max(0, (column.width - textWidth(label, 6.8, true)) / 2)
      doc.ops.push(mutedOp(label, x + offset, top - 11, 6.8, true))
    } else {
      doc.ops.push(mutedOp(column.label, x + 4, top - 11, 6.8, true))
    }
    x += column.width
  })
  doc.ops.push(lineOp(MARGIN, top - height, MARGIN + CONTENT_WIDTH, top - height, 0.6, 0.45))
  doc.y = top - height
}

const PROGRAM_SIZE = 8.6
const PROGRAM_LINE = 10.5

const programLinesOf = (program: StudentsPdfProgram): string[] =>
  wrapLines(`${program.code}   ${program.title}`, PROGRAM_COLUMNS[0].width - 8, PROGRAM_SIZE, 2)

/** The exact height a program row needs, so a block can be measured before it is drawn. */
const programRowHeight = (program: StudentsPdfProgram): number =>
  Math.max(1, programLinesOf(program).length) * PROGRAM_LINE + 6

/** The height of one student's block, so a page break never leaves a name on its own. */
const studentBlockHeight = (student: StudentsPdfStudent): number => {
  const head = 48 // name line, then the chest / code / category / DOB row
  const tail = 26 // the rule under the block and the gap before the next one
  if (student.programs.length === 0) return head + 18 + tail
  const rows = student.programs.reduce((total, program) => total + programRowHeight(program), 0)
  return head + 16 + rows + tail
}

const drawProgramRow = (doc: DocState, program: StudentsPdfProgram): void => {
  const size = PROGRAM_SIZE
  const lineHeight = PROGRAM_LINE
  const programLines = programLinesOf(program)
  const rowHeight = programRowHeight(program)
  if (doc.y - rowHeight < MARGIN + 26) {
    breakPage(doc)
    drawProgramHeaderRow(doc)
  }
  const top = doc.y
  let x = MARGIN

  programLines.forEach((line, index) => {
    drawText(doc, line, x + 4, top - 11 - index * lineHeight, size, index === 0)
  })
  x += PROGRAM_COLUMNS[0].width

  const cells: Array<{ text: string; muted?: boolean }> = [
    { text: program.entryCode || '—' },
    { text: program.type },
    { text: program.status },
    { text: program.score || 'Not scored', muted: !program.score },
  ]
  cells.forEach((cell, index) => {
    const column = PROGRAM_COLUMNS[index + 1]
    const clean = trimToWidth(cell.text, column.width - 4, size)
    const offset = Math.max(0, (column.width - textWidth(clean, size)) / 2)
    if (cell.muted) drawMuted(doc, clean, x + offset, top - 11, size)
    else drawText(doc, clean, x + offset, top - 11, size)
    x += column.width
  })

  doc.y = top - rowHeight
  doc.ops.push(lineOp(MARGIN, doc.y, MARGIN + CONTENT_WIDTH, doc.y, 0.3, 0.9))
}

const drawStudentBlock = (doc: DocState, student: StudentsPdfStudent, index: number): void => {
  // A whole student stays on one page whenever it fits on one, so a name is never
  // stranded at the bottom with its programs overleaf. The gap that follows the
  // block may fall off the page; only the block itself has to fit.
  ensureSpace(doc, studentBlockHeight(student) - 16)
  const top = doc.y

  doc.ops.push(goldOp(String(index + 1).padStart(2, '0'), MARGIN, top - 11, 9.5, true))
  drawText(doc, trimToWidth(student.fullName, CONTENT_WIDTH - 120, 12, true), MARGIN + 22, top - 11, 12, true)
  const rightLabel = student.programs.length === 1 ? '1 program' : `${student.programs.length} programs`
  drawRight(doc, rightLabel, MARGIN + CONTENT_WIDTH, top - 11, 8.5, { muted: true })
  doc.y = top - 18

  drawDetails(doc, student)
  doc.y -= 4

  if (student.programs.length === 0) {
    drawMuted(doc, 'Not entered in any program yet.', MARGIN, doc.y - 9, 8.6)
    doc.y -= 18
  } else {
    drawProgramHeaderRow(doc)
    student.programs.forEach((program) => drawProgramRow(doc, program))
  }
  doc.y -= 10
  doc.ops.push(lineOp(MARGIN, doc.y, MARGIN + CONTENT_WIDTH, doc.y, 0.5, HAIRLINE))
  doc.y -= 16
}

/** Build the document. */
export const buildStudentsPdf = async (input: StudentsPdfInput): Promise<Blob> => {
  const logo = await loadLogo()
  const doc = newDoc(input, logo)
  const programCount = input.students.reduce((total, student) => total + student.programs.length, 0)
  const scoredCount = input.students.reduce(
    (total, student) => total + student.programs.filter((program) => Boolean(program.score)).length,
    0,
  )

  drawMasthead(doc, input, programCount, scoredCount)
  input.students.forEach((student, index) => drawStudentBlock(doc, student, index))

  // breakPage draws the running header on every page it opens, so nothing else to stamp.
  breakPage(doc)
  const pages = doc.pages.length > 0 ? doc.pages : [[]]
  const pageCount = pages.length

  const stamped = pages.map((ops, index) => {
    const footer =
      `BT /F1 7.5 Tf 0.45 g 1 0 0 1 ${MARGIN.toFixed(2)} ${(MARGIN - 18).toFixed(2)} Tm ` +
      `(${escapeText(`${input.collegeCode}  ·  Student list`)}) Tj ET 0 g ` +
      `BT /F1 7.5 Tf 0.45 g 1 0 0 1 ${(PAGE_WIDTH - MARGIN - 60).toFixed(2)} ${(MARGIN - 18).toFixed(
        2,
      )} Tm (${escapeText(`Page ${index + 1} of ${pageCount}`)}) Tj ET 0 g`
    return [...ops, footer]
  })

  const encoder = new TextEncoder()
  const chunks: Uint8Array[] = []
  let total = 0
  const push = (bytes: Uint8Array): void => {
    chunks.push(bytes)
    total += bytes.length
  }
  const pushText = (text: string): void => {
    push(encoder.encode(text))
  }
  const offsets: number[] = []
  const beginObject = (number: number): void => {
    offsets[number] = total
  }

  const pageObjectNumber = (index: number): number => 5 + index * 2
  const contentObjectNumber = (index: number): number => 5 + index * 2 + 1
  const imageObjectNumber = 5 + pageCount * 2

  pushText('%PDF-1.4\n')
  beginObject(1)
  pushText('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n')
  beginObject(2)
  pushText(
    `2 0 obj\n<< /Type /Pages /Kids [${stamped
      .map((_, index) => `${pageObjectNumber(index)} 0 R`)
      .join(' ')}] /Count ${pageCount} >>\nendobj\n`,
  )
  beginObject(3)
  pushText('3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n')
  beginObject(4)
  pushText(
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n',
  )

  stamped.forEach((ops, index) => {
    const pageNumber = pageObjectNumber(index)
    const contentNumber = contentObjectNumber(index)
    beginObject(pageNumber)
    pushText(
      `${pageNumber} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH.toFixed(2)} ${PAGE_HEIGHT.toFixed(
        2,
      )}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >>${
        logo ? ` /XObject << /Im1 ${imageObjectNumber} 0 R >>` : ''
      } >> /Contents ${contentNumber} 0 R >>\nendobj\n`,
    )
    beginObject(contentNumber)
    const content = ops.join('\n') || 'BT /F1 11 Tf 1 0 0 1 48 800 Tm () Tj ET'
    pushText(`${contentNumber} 0 obj\n<< /Length ${content.length} >>\nstream\n${content}\nendstream\nendobj\n`)
  })

  if (logo) {
    beginObject(imageObjectNumber)
    pushText(
      `${imageObjectNumber} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${logo.width} /Height ${logo.height} ` +
        `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /Length ${logo.data.length} >>\nstream\n`,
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
  return new Blob([bytes], { type: 'application/pdf' })
}
