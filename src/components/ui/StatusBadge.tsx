import React from 'react'
import { cn } from '@/utils/cn'

type Variant = 'gold' | 'green' | 'terracotta' | 'muted' | 'danger'

const VARIANT_CLASSES: Record<Variant, { badge: string; dot: string }> = {
  gold: {
    badge: 'bg-[#FCE08B]/20 text-[#FCE08B] border-[#FCE08B]/35',
    dot: 'bg-[#FCE08B]',
  },
  green: {
    badge: 'bg-[#7FE5A8]/18 text-[#4cc982] border-[#7FE5A8]/35',
    dot: 'bg-[#7FE5A8]',
  },
  terracotta: {
    badge: 'bg-[#C9A7F5]/20 text-[#9c78ea] border-[#C9A7F5]/35',
    dot: 'bg-[#C9A7F5]',
  },
  muted: {
    badge: 'bg-zinc-500/12 text-zinc-400 border-zinc-500/25',
    dot: 'bg-zinc-400',
  },
  danger: {
    badge: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
    dot: 'bg-rose-400',
  },
}

export const StatusBadge: React.FC<{
  label: string
  variant?: Variant
  className?: string
}> = ({ label, variant = 'gold', className }) => {
  const styles = VARIANT_CLASSES[variant]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold tracking-wide capitalize whitespace-nowrap',
        styles.badge,
        className
      )}
    >
      <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', styles.dot)} />
      {label}
    </span>
  )
}
