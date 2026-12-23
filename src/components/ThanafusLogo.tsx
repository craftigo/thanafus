import React from 'react'
import { motion } from 'motion/react'

interface ThanafusLogoProps {
  size?: 'sm' | 'md' | 'hero'
  className?: string
}

export const ThanafusLogo: React.FC<ThanafusLogoProps> = ({ size = 'sm', className = '' }) => {
  const heightCls = size === 'hero' ? 'h-24 sm:h-32' : size === 'md' ? 'h-11' : 'h-8'

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      whileHover={{ y: -2, scale: 1.03 }}
      transition={{ duration: 0.35 }}
      className={`relative inline-flex items-center rounded-xl bg-white/95 px-3 py-1 border border-[#389AC4]/35 shadow-[0_6px_22px_rgba(37,166,205,0.22)] overflow-hidden ${className}`}
    >
      {size === 'hero' && (
        <motion.span
          aria-hidden="true"
          animate={{ scale: [0.96, 1.12, 0.96], opacity: [0.55, 0, 0.55] }}
          transition={{ duration: 2.6, repeat: Infinity, ease: 'easeOut' }}
          className="pointer-events-none absolute -inset-1 rounded-2xl border-2 border-[#2B388E]/45"
        />
      )}
      <img
        src="/thanafus-logo.png"
        alt="THANAFUS 7.0 — Unlimited Data : 1G Support"
        className={`${heightCls} w-auto object-contain relative z-10`}
      />
    </motion.div>
  )
}
