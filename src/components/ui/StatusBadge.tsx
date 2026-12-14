import React from 'react'
import { cn } from '@/utils/cn'

type Variant = 'gold' | 'green' | 'terracotta' | 'muted' | 'danger'

const VARIANT_CLASSES: Record<Variant, string> = {
  gold: 'bg-[#D9FF3F] text-[#0D0D0D] border-[#0D0D0D] font-bold',
  green: 'bg-emerald-400 text-[#0D0D0D] border-[#0D0D0D] font-bold',
  terracotta: 'bg-[#FF4D2E] text-[#FFFFFF] border-[#0D0D0D] font-bold',
  muted: 'bg-[#202020] text-[#A1A19A] border-[#3A3A36]',
  danger: 'bg-[#FF4D2E]/20 text-[#FF4D2E] border-[#FF4D2E]',
}

export const StatusBadge: React.FC<{
  label: string
  variant?: Variant
  className?: string
}> = ({ label, variant = 'gold', className }) => {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-[10px] font-mono tracking-wider uppercase',
        VARIANT_CLASSES[variant],
        className
      )}
    >
      {label}
    </span>
  )
}
