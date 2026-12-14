import { useMemo, useState, type ReactNode } from 'react'
import { ArrowUpDown, ChevronLeft, ChevronRight, Search } from 'lucide-react'
import { cn } from '@/utils/cn'

export interface DataTableColumn<TData> {
  id?: string
  header: string
  accessorKey?: keyof TData
  cell?: (row: TData) => ReactNode
  sortable?: boolean
}

interface DataTableProps<TData extends Record<string, any>> {
  data: TData[]
  columns: DataTableColumn<TData>[]
  searchPlaceholder?: string
  pageSize?: number
  light?: boolean
  emptyMessage?: string
}

export function DataTable<TData extends Record<string, any>>({
  data,
  columns,
  searchPlaceholder = 'Search records...',
  pageSize = 8,
  light = false,
  emptyMessage = 'No matching demonstration records found.',
}: DataTableProps<TData>) {
  const [globalFilter, setGlobalFilter] = useState('')
  const [sortKey, setSortKey] = useState<keyof TData | null>(null)
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')
  const [pageIndex, setPageIndex] = useState(0)

  const filtered = useMemo(() => {
    const q = globalFilter.trim().toLowerCase()
    if (!q) return data
    return data.filter((row) =>
      Object.values(row).some((val) => String(val ?? '').toLowerCase().includes(q))
    )
  }, [data, globalFilter])

  const sorted = useMemo(() => {
    if (!sortKey) return filtered
    return [...filtered].sort((a, b) => {
      const av = a[sortKey]
      const bv = b[sortKey]
      if (typeof av === 'number' && typeof bv === 'number') {
        return sortDir === 'asc' ? av - bv : bv - av
      }
      return sortDir === 'asc'
        ? String(av ?? '').localeCompare(String(bv ?? ''))
        : String(bv ?? '').localeCompare(String(av ?? ''))
    })
  }, [filtered, sortKey, sortDir])

  const pageCount = Math.max(1, Math.ceil(sorted.length / pageSize))
  const safePage = Math.min(pageIndex, pageCount - 1)
  const pageRows = sorted.slice(safePage * pageSize, safePage * pageSize + pageSize)

  const toggleSort = (key?: keyof TData) => {
    if (!key) return
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortKey(key)
      setSortDir('asc')
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
          <input
            type="text"
            value={globalFilter}
            onChange={(e) => {
              setGlobalFilter(e.target.value)
              setPageIndex(0)
            }}
            placeholder={searchPlaceholder}
            className={cn(
              'w-full rounded-xl border pl-9 pr-3 py-2 text-sm outline-none transition',
              light
                ? 'bg-white border-[#0D0D0D] text-[#0D0D0D] focus:ring-2 focus:ring-[#0D0D0D]'
                : 'bg-[#0D0D0D] border-[#2E2E2B] text-[#F5F2EA] focus:border-[#D9FF3F]'
            )}
          />
        </div>
        <div className="text-xs opacity-65">
          Showing {pageRows.length} of {sorted.length} records
        </div>
      </div>

      <div
        className={cn(
          'overflow-x-auto rounded-xl border-2',
          light ? 'border-[#0D0D0D] bg-white shadow-[4px_4px_0px_#0D0D0D]' : 'border-[#2E2E2B] bg-[#161616]'
        )}
      >
        <table className="w-full text-left text-sm">
          <thead
            className={cn(
              'text-xs font-mono uppercase tracking-wider border-b-2',
              light
                ? 'bg-[#F5F2EA] text-[#0D0D0D] border-[#0D0D0D]'
                : 'bg-[#0D0D0D] text-[#D9FF3F] border-[#2E2E2B]'
            )}
          >
            <tr>
              {columns.map((col, idx) => (
                <th key={col.id ?? String(col.accessorKey ?? idx)} className="px-4 py-3 font-medium whitespace-nowrap">
                  {col.accessorKey && col.sortable !== false ? (
                    <button
                      type="button"
                      onClick={() => toggleSort(col.accessorKey)}
                      className="inline-flex items-center gap-1.5 hover:opacity-100 cursor-pointer"
                    >
                      <span>{col.header}</span>
                      <ArrowUpDown className="w-3 h-3 opacity-50" />
                    </button>
                  ) : (
                    <span>{col.header}</span>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-current/10">
            {pageRows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-10 text-center text-sm opacity-60">
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              pageRows.map((row, rIdx) => (
                <tr
                  key={String(row.id ?? rIdx)}
                  className={cn(
                    'transition-colors',
                    light ? 'hover:bg-[#D9FF3F]/30' : 'hover:bg-[#202020]'
                  )}
                >
                  {columns.map((col, cIdx) => (
                    <td key={col.id ?? String(col.accessorKey ?? cIdx)} className="px-4 py-3 whitespace-nowrap">
                      {col.cell
                        ? col.cell(row)
                        : col.accessorKey
                          ? String(row[col.accessorKey] ?? '')
                          : ''}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {pageCount > 1 && (
        <div className="flex items-center justify-between text-xs">
          <span className="opacity-65">
            Page {safePage + 1} of {pageCount}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
              disabled={safePage === 0}
              className="rounded-lg border border-current/15 px-2.5 py-1.5 disabled:opacity-35 hover:bg-current/5 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setPageIndex((p) => Math.min(pageCount - 1, p + 1))}
              disabled={safePage >= pageCount - 1}
              className="rounded-lg border border-current/15 px-2.5 py-1.5 disabled:opacity-35 hover:bg-current/5 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
