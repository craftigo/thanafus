import React, { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { prefersReducedMotion } from '@/animations/motionConfig'

export const OpeningCurtain: React.FC = () => {
  const [visible, setVisible] = useState(() => {
    if (typeof window === 'undefined') return false
    if (prefersReducedMotion()) return false
    return !sessionStorage.getItem('thanafus-curtain-seen')
  })

  useEffect(() => {
    if (!visible) return
    const timer = setTimeout(() => {
      setVisible(false)
      sessionStorage.setItem('thanafus-curtain-seen', '1')
    }, 1150)
    return () => clearTimeout(timer)
  }, [visible])

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ y: '-100%', transition: { duration: 0.65, ease: [0.22, 1, 0.36, 1] } }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#0D0D0D] text-[#F5F2EA] pointer-events-none border-b-4 border-[#D9FF3F]"
        >
          <motion.div
            initial={{ opacity: 0, letterSpacing: '0.5em', filter: 'blur(8px)' }}
            animate={{ opacity: 1, letterSpacing: '0.18em', filter: 'blur(0px)' }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            className="font-display text-4xl sm:text-6xl font-extrabold tracking-[0.18em] text-[#D9FF3F]"
          >
            THANAFUS
          </motion.div>
          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.7, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
            className="mt-3 h-[3px] w-44 origin-center bg-[#FF4D2E]"
          />
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.9 }}
            transition={{ delay: 0.25 }}
            className="mt-3 text-[11px] font-mono uppercase tracking-[0.35em] text-[#F5F2EA]"
          >
            INTER-COLLEGE ART FEST • DEMO
          </motion.p>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
