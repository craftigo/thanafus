/**
 * The registration desk's student list, as a printed document.
 *
 * One college per page, its students listed with everything the desk asks at the
 * counter, and a blank box at the left of every line so the sheet can be ticked off by
 * hand. That way a college's page can be handed to its own desk without carrying the
 * whole fest around. A4 portrait, ruled, in the same house style as the other printed
 * forms, with a repeated running header and page numbers. Plain PDF operators, so the
 * app still needs no PDF library.
 */
import { loadLogo, type PdfImage } from '@/utils/printFormsPdf'

export interface DeskPdfStudent {
  name: string
  dob: string
  category: string
  chestNumber: string
  codeLetter: string
  collegeName: string
  collegeCode: string
  gateway: string
  entries: string
}

export interface DeskPdfCollege {
  collegeCode: string
  collegeName: string
  gateway: string
  students: DeskPdfStudent[]
}

export interface DeskPdfInput {
  colleges: DeskPdfCollege[]
  generatedAt: Date
  /** "All gateways", or the college the list belongs to. */
  scope: string
}

const PAGE_WIDTH = 595.28
const PAGE_HEIGHT = 841.89
const MARGIN = 36
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2

const INK: [number, number, number] = [0.055, 0.055, 0.07]
const GOLD: [number, number, number] = [0.957, 0.651, 0.161]
const GREY_LABEL = 0.42
const GREY_LINE = 0.62
const HAIRLINE = 0.82
const ZEBRA: [number, number, number] = [0.968, 0.968, 0.962]
const BAND: [number, number, number] = [0.945, 0.925, 0.882]

interface DocState {
  pages: string[][]
  /** Which college each page belongs to, for the footer. */
  pageColleges: string[]
  ops: string[]
  y: number
  input: DeskPdfInput | null
  logo: PdfImage | null
  /** The college the page being drawn belongs to, for the running header. */
  college: DeskPdfCollege | null
  /** True while a college's list is still running on from the page before. */
  continuing: boolean
}

const escapeText = (value: string): string =>
  String(value)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/\u2014/g, '\\227')
    .replace(/\u2013/g, '\\226')
    .replace(/\u2019/g, '\\222')
    .replace(/\u00b7/g, '\\267')
    .replace(/[^\x20-\x7E]/g, '?')

/** Rough Helvetica width: enough to keep a cell inside its column. */
const textWidth = (text: string, size: number, bold = false): number =>
  text.length * size * (bold ? 0.62 : 0.54)

const trimToWidth = (text: string, width: number, size: number, bold = false): string => {
  if (textWidth(text, size, bold) <= width) return text
  let cut = text
  while (cut.length > 3 && textWidth(`${cut}...`, size, bold) > width) cut = cut.slice(0, -1)
  return `${cut.trimEnd()}...`
}

const wrapLines = (text: string, width: number, size: number, maxLines = 3, bold = false): string[] => {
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

const boxOp = (x: number, y: number, w: number, h: number, grey = 0.35): string =>
  `0.8 w ${grey.toFixed(2)} G ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S 0 G`

const imageOp = (x: number, y: number, width: number, height: number): string =>
  `q ${width.toFixed(2)} 0 0 ${height.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)} cm /Im1 Do Q`

const formatDate = (date: Date): string =>
  date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

// Column layout, in points, adding up to CONTENT_WIDTH.
// Each page is one college, so the college is the band at the top of it rather than a
// column repeated on every line: that space belongs to the entries.
const COLUMNS = {
  tick: 20,
  number: 16,
  name: 118,
  dob: 46,
  chest: 42,
  code: 44,
  entries: CONTENT_WIDTH - (20 + 16 + 118 + 46 + 42 + 44),
}
const COLUMN_X = (() => {
  const x: Record<keyof typeof COLUMNS, number> = {} as Record<keyof typeof COLUMNS, number>
  let running = MARGIN
  for (const key of Object.keys(COLUMNS) as (keyof typeof COLUMNS)[]) {
    x[key] = running
    running += COLUMNS[key]
  }
  return x
})()

const NAME_SIZE = 8.6
const SUB_SIZE = 6.9
const CELL_SIZE = 7.6

const drawRunningHeader = (doc: DocState): void => {
  const top = PAGE_HEIGHT - MARGIN
  doc.ops.push(fillOp(MARGIN, top + 4, CONTENT_WIDTH, 2.2, GOLD))
  doc.ops.push(mutedOp('THANAFUS 7.0  ·  Inter-College Art Fest 2026-27', MARGIN, top - 8, 7.6))
  const right = doc.college ? `${doc.college.collegeCode}  ·  Student list` : 'Registration desk  ·  Student list'
  doc.ops.push(mutedOp(right, MARGIN + CONTENT_WIDTH - textWidth(right, 7.6), top - 8, 7.6))
  doc.ops.push(lineOp(MARGIN, top - 17, MARGIN + CONTENT_WIDTH, top - 17, 0.5, HAIRLINE))
  doc.y = top - 28
}

const drawColumnHeader = (doc: DocState): void => {
  const height = 15
  const top = doc.y
  doc.ops.push(fillOp(MARGIN, top - height, CONTENT_WIDTH, height, [0.92, 0.92, 0.9]))
  const labels: Array<[keyof typeof COLUMNS, string]> = [
    ['tick', ''],
    ['number', '#'],
    ['name', 'NAME'],
    ['dob', 'DOB'],
    ['chest', 'CHEST'],
    ['code', 'CODE'],
    ['entries', 'ENTRIES'],
  ]
  for (const [key, label] of labels) {
    if (!label) continue
    doc.ops.push(mutedOp(label, COLUMN_X[key] + 3, top - 10.5, 6.6, true))
  }
  doc.ops.push(lineOp(MARGIN, top - height, MARGIN + CONTENT_WIDTH, top - height, 0.7, 0.45))
  doc.y = top - height
}

/** The college band that opens each college's page. */
const drawCollegeBand = (doc: DocState, college: DeskPdfCollege, continued: boolean): void => {
  const height = 34
  const top = doc.y
  doc.ops.push(fillOp(MARGIN, top - height, CONTENT_WIDTH, height, BAND))
  doc.ops.push(lineOp(MARGIN, top - height, MARGIN + CONTENT_WIDTH, top - height, 0.7, 0.45))
  const name = wrapLines(college.collegeName || '(college not named)', CONTENT_WIDTH - 150, 10.5, 2, true)
  let y = top - 13
  for (const line of name) {
    doc.ops.push(textOp(line, MARGIN + 6, y, 10.5, true))
    y -= 12
  }
  doc.ops.push(
    mutedOp(
      `${college.collegeCode}  ·  ${(college.gateway || '—').replace(' · ', ' ')}${continued ? '  ·  continued' : ''}`,
      MARGIN + 6,
      top - height + 8,
      7.4,
    ),
  )
  const count = `${college.students.length} ${college.students.length === 1 ? 'student' : 'students'}`
  doc.ops.push(mutedOp(count, MARGIN + CONTENT_WIDTH - 6 - textWidth(count, 8), top - 14, 8, true))
  doc.y = top - height
}

/** Height one student's line needs, so a long name or a long entry list is never cut. */
const rowHeight = (student: DeskPdfStudent): number => {
  const nameLines = wrapLines(student.name || '(no name)', COLUMNS.name - 6, NAME_SIZE, 2, true).length
  const entryLines = wrapLines(student.entries || 'No entries yet', COLUMNS.entries - 6, CELL_SIZE, 3).length
  const nameBlock = nameLines * 9.6 + 7.4
  const entryBlock = entryLines * 8.4
  return Math.max(21, nameBlock, entryBlock) + 6
}

const drawRow = (doc: DocState, student: DeskPdfStudent, index: number): void => {
  const height = rowHeight(student)
  const top = doc.y
  if (index % 2 === 1) doc.ops.push(fillOp(MARGIN, top - height, CONTENT_WIDTH, height, ZEBRA))

  // The box the desk ticks.
  doc.ops.push(boxOp(COLUMN_X.tick + 4, top - 15, 10, 10))
  doc.ops.push(mutedOp(String(index + 1), COLUMN_X.number + 2, top - 12, 6.8))

  let y = top - 10.5
  for (const line of wrapLines(student.name || '(no name)', COLUMNS.name - 6, NAME_SIZE, 2, true)) {
    doc.ops.push(textOp(line, COLUMN_X.name + 3, y, NAME_SIZE, true))
    y -= 9.6
  }
  doc.ops.push(mutedOp(student.category || '—', COLUMN_X.name + 3, y, SUB_SIZE))

  doc.ops.push(textOp(student.dob || '—', COLUMN_X.dob + 3, top - 12, CELL_SIZE))
  doc.ops.push(textOp(student.chestNumber || '—', COLUMN_X.chest + 3, top - 12, CELL_SIZE))
  doc.ops.push(
    textOp(student.codeLetter || 'no code', COLUMN_X.code + 3, top - 12, CELL_SIZE, Boolean(student.codeLetter)),
  )

  let entryY = top - 11
  for (const line of wrapLines(student.entries || 'No entries yet', COLUMNS.entries - 6, CELL_SIZE, 3)) {
    doc.ops.push(mutedOp(line, COLUMN_X.entries + 3, entryY, CELL_SIZE))
    entryY -= 8.4
  }

  doc.ops.push(lineOp(MARGIN, top - height, MARGIN + CONTENT_WIDTH, top - height, 0.5, HAIRLINE))
  doc.y = top - height
}

const collegeLabel = (college: DeskPdfCollege | null): string =>
  college ? `${college.collegeCode}  ·  ${college.collegeName}` : 'THANAFUS 7.0  ·  Registration desk'

const startPage = (doc: DocState, continuing: boolean): void => {
  doc.pages.push(doc.ops)
  doc.pageColleges.push(collegeLabel(doc.college))
  doc.ops = []
  doc.y = PAGE_HEIGHT - MARGIN
  doc.continuing = continuing
  drawRunningHeader(doc)
  if (continuing && doc.college) drawCollegeBand(doc, doc.college, true)
  drawColumnHeader(doc)
}

const breakPage = (doc: DocState): void => {
  if (doc.ops.length === 0) return
  startPage(doc, true)
}

const ensureSpace = (doc: DocState, height: number): void => {
  if (doc.y - height < MARGIN + 26) breakPage(doc)
}

const drawMasthead = (doc: DocState, input: DeskPdfInput): void => {
  const top = PAGE_HEIGHT - MARGIN
  doc.ops.push(fillOp(MARGIN, top + 4, CONTENT_WIDTH, 2.2, GOLD))
  doc.y = top - 2

  let titleX = MARGIN
  let drop = 40
  if (doc.logo && doc.logo.width > 0) {
    const crestHeight = 48
    const crestWidth = (doc.logo.width / doc.logo.height) * crestHeight
    doc.ops.push(imageOp(MARGIN, doc.y - 6 - crestHeight, crestWidth, crestHeight))
    titleX = MARGIN + crestWidth + 14
    drop = Math.max(40, crestHeight + 12)
  }

  doc.ops.push(textOp('THANAFUS 7.0', titleX, doc.y - 16, 20, true))
  doc.ops.push(mutedOp('Inter-College Art Fest 2026-27', titleX, doc.y - 29, 9))
  const badge = 'STUDENT LIST'
  doc.ops.push(goldOp(badge, MARGIN + CONTENT_WIDTH - textWidth(badge, 9, true), doc.y - 16, 9, true))
  const scope = trimToWidth(input.scope, CONTENT_WIDTH / 2, 8)
  doc.ops.push(mutedOp(scope, MARGIN + CONTENT_WIDTH - textWidth(scope, 8), doc.y - 29, 8))
  doc.y -= drop
  doc.ops.push(lineOp(MARGIN, doc.y, MARGIN + CONTENT_WIDTH, doc.y, 1, 0.2))
  doc.y -= 16

  const studentCount = input.colleges.reduce((total, college) => total + college.students.length, 0)
  const studentWord = studentCount === 1 ? 'student' : 'students'
  const collegeWord = input.colleges.length === 1 ? 'college' : 'colleges'
  doc.ops.push(textOp(`${studentCount} ${studentWord}  ·  ${input.colleges.length} ${collegeWord}`, MARGIN, doc.y, 11, true))
  const generated = `Generated ${formatDate(input.generatedAt)}`
  doc.ops.push(mutedOp(generated, MARGIN + CONTENT_WIDTH - textWidth(generated, 8), doc.y, 8))
  doc.y -= 13
  doc.ops.push(
    mutedOp('One college per page. Tick the box at the left of each line as the student is marked present.', MARGIN, doc.y, 8),
  )
  doc.y -= 12
  doc.ops.push(lineOp(MARGIN, doc.y, MARGIN + CONTENT_WIDTH, doc.y, 0.8, 0.3))
  doc.y -= 12
}

export const buildDeskStudentsPdf = async (input: DeskPdfInput): Promise<Blob> => {
  const logo = await loadLogo()
  const doc: DocState = {
    pages: [],
    pageColleges: [],
    ops: [],
    y: PAGE_HEIGHT - MARGIN,
    input,
    logo,
    college: null,
    continuing: false,
  }

  drawMasthead(doc, input)

  input.colleges.forEach((college, collegeIndex) => {
    if (collegeIndex === 0) {
      // The first college starts under the masthead rather than on a page of its own.
      doc.college = college
      drawCollegeBand(doc, college, false)
      drawColumnHeader(doc)
    } else {
      doc.pages.push(doc.ops)
      doc.pageColleges.push(collegeLabel(doc.college))
      doc.ops = []
      doc.y = PAGE_HEIGHT - MARGIN
      doc.college = college
      doc.continuing = false
      drawRunningHeader(doc)
      drawCollegeBand(doc, college, false)
      drawColumnHeader(doc)
    }
    college.students.forEach((student, index) => {
      ensureSpace(doc, rowHeight(student))
      drawRow(doc, student, index)
    })
  })

  if (doc.ops.length > 0) {
    doc.pages.push(doc.ops)
    doc.pageColleges.push(collegeLabel(doc.college))
  }
  const pages = doc.pages.length > 0 ? doc.pages : [[]]
  const pageCount = pages.length

  const stamped = pages.map((ops, index) => {
    const footerLeft = doc.pageColleges[index] ?? 'THANAFUS 7.0  ·  Registration desk'
    const footer =
      `BT /F1 7.2 Tf 0.45 g 1 0 0 1 ${MARGIN.toFixed(2)} ${(MARGIN - 14).toFixed(2)} Tm ` +
      `(${escapeText(footerLeft)}) Tj ET 0 g ` +
      `BT /F1 7.2 Tf 0.45 g 1 0 0 1 ${(PAGE_WIDTH - MARGIN - 62).toFixed(2)} ${(MARGIN - 14).toFixed(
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
  const kids = Array.from({ length: pageCount }, (_, index) => `${pageObjectNumber(index)} 0 R`).join(' ')
  pushText(`2 0 obj\n<< /Type /Pages /Kids [${kids}] /Count ${pageCount} >>\nendobj\n`)
  beginObject(3)
  pushText('3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n')
  beginObject(4)
  pushText('4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n')

  stamped.forEach((ops, index) => {
    const content = ops.join('\n')
    const bytes = encoder.encode(content)
    beginObject(contentObjectNumber(index))
    pushText(`${contentObjectNumber(index)} 0 obj\n<< /Length ${bytes.length} >>\nstream\n`)
    push(bytes)
    pushText('\nendstream\nendobj\n')

    beginObject(pageObjectNumber(index))
    const resources = logo
      ? `<< /Font << /F1 3 0 R /F2 4 0 R >> /XObject << /Im1 ${imageObjectNumber} 0 R >> >>`
      : '<< /Font << /F1 3 0 R /F2 4 0 R >> >>'
    pushText(
      `${pageObjectNumber(index)} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH.toFixed(
        2,
      )} ${PAGE_HEIGHT.toFixed(2)}] /Resources ${resources} /Contents ${contentObjectNumber(index)} 0 R >>\nendobj\n`,
    )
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
  pushText(`xref\n0 ${objectCount + 1}\n0000000000 65535 f \n`)
  for (let number = 1; number <= objectCount; number += 1) {
    pushText(`${String(offsets[number] ?? 0).padStart(10, '0')} 00000 n \n`)
  }
  pushText(`trailer\n<< /Size ${objectCount + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`)

  return new Blob(chunks as BlobPart[], { type: 'application/pdf' })
}

export const downloadDeskStudentsPdf = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

/** thanafus-student-list-2026-12-26.pdf */
export const deskStudentListFileName = (now = new Date()): string => {
  const stamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  return `thanafus-student-list-${stamp}.pdf`
}
