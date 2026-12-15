import React, { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check, ChevronDown } from 'lucide-react'
import { cn } from '@/utils/cn'

export interface SelectOption {
  value: string
  label: string
  group?: string
  badge?: string
}

interface CustomSelectProps {
  value: string
  onChange: (value: string) => void
  options: SelectOption[]
  placeholder?: string
  disabled?: boolean
  className?: string
  ariaLabel?: string
}

export const CustomSelect: React.FC<CustomSelectProps> = ({
  value,
  onChange,
  options,
  placeholder = 'Select an option...',
  disabled = false,
  className = '',
  ariaLabel,
}) => {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [])

  const selected = options.find((o) => o.value === value)
  const groups = Array.from(new Set(options.map((o) => o.group || '')))

  return (
    <div ref={ref} className={cn('relative', className)}>
      <button
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        onClick={() => !disabled && setOpen((v) => !v)}
        className={cn(
          'w-full flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-[#091229] px-3.5 py-2.5 text-xs font-semibold text-white outline-none transition hover:border-[#1D9FD8]/60 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed',
          open && 'border-[#1D9FD8] ring-2 ring-[#1D9FD8]/25'
        )}
      >
        <span className="truncate text-left">{selected ? selected.label : placeholder}</span>
        <ChevronDown className={cn('w-4 h-4 text-[#38BDF8] shrink-0 transition-transform', open && 'rotate-180')} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            className="absolute left-0 right-0 mt-1.5 z-50 max-h-72 overflow-y-auto rounded-xl border border-[#1D9FD8]/35 bg-[#091229]/98 backdrop-blur-xl shadow-2xl p-1.5"
          >
            {groups.map((grp) => {
              const items = options.filter((o) => (o.group || '') === grp)
              return (
                <div key={grp || 'default'} className="mb-1 last:mb-0">
                  {grp && (
                    <div className="px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-widest text-[#F5A623]">
                      {grp}
                    </div>
                  )}
                  {items.map((opt) => {
                    const active = opt.value === value
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => {
                          onChange(opt.value)
                          setOpen(false)
                        }}
                        className={cn(
                          'w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs text-left transition cursor-pointer',
                          active
                            ? 'bg-gradient-to-r from-[#1E2A78] to-[#1D9FD8] text-white font-bold'
                            : 'text-slate-200 hover:bg-white/10'
                        )}
                      >
                        <span className="truncate">{opt.label}</span>
                        <span className="flex items-center gap-1.5 shrink-0">
                          {opt.badge && (
                            <span className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] text-[#38BDF8]">
                              {opt.badge}
                            </span>
                          )}
                          {active && <Check className="w-3.5 h-3.5 text-[#F5A623]" />}
                        </span>
                      </button>
                    )
                  })}
                </div>
              )
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
