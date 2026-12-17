// Minimal, dependency-free PDF writer for the schedule export.
// Text-only A4 pages in Helvetica, built with plain PDF operators so the app
// does not need a PDF library at build or run time.

export interface PdfLine {
  text: string
  size?: number
  bold?: boolean
  gap?: number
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
    .replace(/\u00b7/g, '\u0001')
    .replace(/[^\x20-\x7E\u0001]/g, '?')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/\u0001/g, '\\267')
}

interface PlacedLine {
  text: string
  size: number
  bold?: boolean
  y: number
}

export function buildSchedulePdf(lines: PdfLine[]): Blob {
  const pages: PlacedLine[][] = []
  let current: PlacedLine[] = []
  let y = PAGE_HEIGHT - MARGIN

  for (const line of lines) {
    const size = line.size || 11
    const gap = line.gap || 0
    if (current.length > 0 && (y - LINE_HEIGHT - gap < MARGIN || current.length >= MAX_LINES_PER_PAGE)) {
      pages.push(current)
      current = []
      y = PAGE_HEIGHT - MARGIN
    }
    y -= gap
    current.push({ text: line.text, size, bold: line.bold, y })
    y -= LINE_HEIGHT
  }
  if (current.length > 0) pages.push(current)

  const objects: string[] = []
  const pageCount = pages.length || 1
  const pageObjectNumbers: number[] = []
  let nextNumber = 5
  for (let i = 0; i < pageCount; i += 1) {
    pageObjectNumbers.push(nextNumber)
    nextNumber += 2
  }

  const contentOf = (pageLines: PlacedLine[]): string =>
    pageLines
      .map((line) => {
        const font = line.bold ? '/F2' : '/F1'
        return `BT ${font} ${line.size} Tf 1 0 0 1 ${MARGIN.toFixed(2)} ${line.y.toFixed(2)} Tm (${escapeText(line.text)}) Tj ET`
      })
      .join('\n')

  const pageObjects: string[][] = pages.map((pageLines, idx) => {
    const pageNumber = pageObjectNumbers[idx]
    const contentNumber = pageNumber + 1
    const page =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH.toFixed(2)} ${PAGE_HEIGHT.toFixed(2)}] ` +
      `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentNumber} 0 R >>`
    const content = contentOf(pageLines) || 'BT /F1 11 Tf 1 0 0 1 48 800 Tm () Tj ET'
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
