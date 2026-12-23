import React, { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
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
  const [coords, setCoords] = useState<{ top: number; left: number; width: number; openUp: boolean }>({
    top: 0,
    left: 0,
    width: 200,
    openUp: false,
  })
  const ref = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  const updatePosition = () => {
    if (!ref.current) return
    const rect = ref.current.getBoundingClientRect()
    const spaceBelow = window.innerHeight - rect.bottom
    const openUp = spaceBelow < 260 && rect.top > spaceBelow
    setCoords({
      top: openUp ? rect.top - 6 : rect.bottom + 6,
      left: rect.left,
      width: Math.max(rect.width, 160),
      openUp,
    })
  }

  useEffect(() => {
    if (!open) return
    updatePosition()
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node
      if (
        ref.current &&
        !ref.current.contains(target) &&
        menuRef.current &&
        !menuRef.current.contains(target)
      ) {
        setOpen(false)
      }
    }
    const onReposition = () => updatePosition()
    document.addEventListener('mousedown', onDocClick)
    window.addEventListener('scroll', onReposition, true)
    window.addEventListener('resize', onReposition)
    return () => {
      document.removeEventListener('mousedown', onDocClick)
      window.removeEventListener('scroll', onReposition, true)
      window.removeEventListener('resize', onReposition)
    }
  }, [open])

  const selected = options.find((o) => o.value === value)
  const groups = Array.from(new Set(options.map((o) => o.group || '')))

  const menu = open
    ? createPortal(
        <AnimatePresence>
          <motion.div
            ref={menuRef}
            initial={{ opacity: 0, y: coords.openUp ? 6 : -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: coords.openUp ? 6 : -6, scale: 0.98 }}
            transition={{ duration: 0.14 }}
            style={{
              position: 'fixed',
              top: coords.openUp ? undefined : coords.top,
              bottom: coords.openUp ? window.innerHeight - coords.top : undefined,
              left: coords.left,
              width: coords.width,
              zIndex: 9999,
            }}
            className="max-h-72 overflow-y-auto rounded-2xl border border-[var(--tf-select-border)] bg-[var(--tf-select-bg)] backdrop-blur-xl shadow-2xl p-1.5"
          >
            {groups.map((grp) => {
              const items = options.filter((o) => (o.group || '') === grp)
              return (
                <div key={grp || 'default'} className="mb-1 last:mb-0">
                  {grp && (
                    <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--tf-select-muted)]">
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
                          'w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs text-left transition cursor-pointer',
                          active
                            ? 'bg-[var(--tf-select-active)] text-[var(--tf-select-text)] font-semibold'
                            : 'text-[var(--tf-select-text)] hover:bg-[var(--tf-select-option-hover)]'
                        )}
                      >
                        <span className="truncate">{opt.label}</span>
                        <span className="flex items-center gap-1.5 shrink-0">
                          {opt.badge && (
                            <span className="px-1.5 py-0.5 rounded-md bg-[var(--tf-select-option-hover)] text-[10px] text-[var(--tf-select-muted)]">
                              {opt.badge}
                            </span>
                          )}
                          {active && <Check className="w-3.5 h-3.5 text-[var(--tf-select-accent)]" />}
                        </span>
                      </button>
                    )
                  })}
                </div>
              )
            })}
          </motion.div>
        </AnimatePresence>,
        document.body
      )
    : null

  return (
    <div ref={ref} className={cn('relative', className)}>
      <button
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        onClick={() => {
          if (disabled) return
          if (!open) updatePosition()
          setOpen((v) => !v)
        }}
        className={cn(
          'w-full flex items-center justify-between gap-2 rounded-full border border-[var(--tf-select-border)] bg-[var(--tf-select-bg)] px-3.5 py-2 text-xs font-medium text-[var(--tf-select-text)] outline-none transition hover:border-[var(--tf-select-accent)]/50 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed',
          open && 'border-[var(--tf-select-accent)] ring-2 ring-[var(--tf-select-accent)]/20'
        )}
      >
        <span className="truncate text-left">{selected ? selected.label : placeholder}</span>
        <ChevronDown className={cn('w-3.5 h-3.5 text-[var(--tf-select-muted)] shrink-0 transition-transform', open && 'rotate-180')} />
      </button>
      {menu}
    </div>
  )
}
