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
              'w-full rounded-2xl border pl-9 pr-3 py-2 text-xs outline-none transition',
              light
                ? 'bg-[#FFFFFF] border-[#231F20]/12 text-[#231F20] placeholder:text-[#78757c] focus:border-[#2B388E] focus:ring-2 focus:ring-[#2B388E]/20'
                : 'bg-[#1a181f] border-white/[0.09] text-[#f4f3f6] placeholder:text-[#6B6A73] focus:border-[#2B388E]/70 focus:ring-2 focus:ring-[#2B388E]/15'
            )}
          />
        </div>
        <div className="text-[11px] tabular-nums opacity-60">
          Showing {pageRows.length} of {sorted.length} records
        </div>
      </div>

      <div
        className={cn(
          'overflow-x-auto rounded-3xl border',
          light
            ? 'border-[#231F20]/10 bg-[#FFFFFF] shadow-[0_6px_20px_-10px_rgba(28,27,31,0.12)]'
            : 'border-white/[0.075] bg-[#17151b]'
        )}
      >
        <table className="w-full text-left text-xs">
          <thead
            className={cn(
              'text-[11px] uppercase tracking-wider border-b',
              light
                ? 'bg-[#EDEFF5] text-[#5c5960] border-[#231F20]/[0.08]'
                : 'bg-white/[0.03] text-[#5C5B63] border-white/[0.06]'
            )}
          >
            <tr>
              {columns.map((col, idx) => (
                <th key={col.id ?? String(col.accessorKey ?? idx)} className="px-4 py-3 font-semibold whitespace-nowrap">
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
          <tbody className={cn('divide-y', light ? 'divide-[#231F20]/[0.07]' : 'divide-white/[0.05]')}>
            {pageRows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-12 text-center text-xs opacity-60">
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              pageRows.map((row, rIdx) => (
                <tr
                  key={String(row.id ?? rIdx)}
                  className={cn(
                    'transition-colors',
                    light ? 'hover:bg-[#EDEFF5]/70' : 'hover:bg-white/[0.035]'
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
