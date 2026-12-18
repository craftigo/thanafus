/** A small CSV reader/writer for the import and export buttons. */

/** Parse CSV text into rows of cells. Handles quotes, escaped quotes and CRLF. */
export const parseCsv = (text: string): string[][] => {
  const clean = text.replace(/^\uFEFF/, '')
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i]
    if (quoted) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          field += '"'
          i += 1
        } else {
          quoted = false
        }
      } else {
        field += ch
      }
      continue
    }
    if (ch === '"') {
      quoted = true
      continue
    }
    if (ch === ',') {
      row.push(field)
      field = ''
      continue
    }
    if (ch === '\r') continue
    if (ch === '\n') {
      row.push(field)
      rows.push(row)
      row = []
      field = ''
      continue
    }
    field += ch
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field)
    rows.push(row)
  }
  return rows.filter((each) => each.some((cell) => cell.trim().length > 0))
}

const cell = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`

/** Write rows as CSV with a BOM, so Excel opens the dashes in titles correctly. */
export const toCsv = (rows: Array<Array<string | number>>): string =>
  `\uFEFF${rows.map((row) => row.map(cell).join(',')).join('\r\n')}`

/** Hand a CSV file to the browser as a download. */
export const downloadCsv = (filename: string, rows: Array<Array<string | number>>) => {
  const blob = new Blob([toCsv(rows)], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

/** Find a column by any of its accepted header names. -1 when it is not there. */
export const columnIndex = (header: string[], names: string[]): number =>
  header.findIndex((each) => names.includes(each.trim().toLowerCase()))
