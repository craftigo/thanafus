import React, { useEffect } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { CheckCircle2, X } from 'lucide-react'
import { useFestStore } from '@/store/useFestStore'

export const ToastBanner: React.FC = () => {
  const toastMessage = useFestStore((s) => s.toastMessage)
  const clearToast = useFestStore((s) => s.clearToast)

  useEffect(() => {
    if (!toastMessage) return
    const timer = setTimeout(() => clearToast(), 3800)
    return () => clearTimeout(timer)
  }, [toastMessage, clearToast])

  return (
    <AnimatePresence>
      {toastMessage && (
        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 16, scale: 0.96 }}
          className="fixed bottom-5 right-5 z-[90] flex items-center gap-3 rounded-xl border-2 border-[#F5A21F] bg-[#231F20] px-4 py-3 text-sm text-[#F5F2EA] shadow-[4px_4px_0px_#F5A21F] max-w-sm"
          role="status"
          aria-live="polite"
        >
          <CheckCircle2 className="w-4 h-4 text-[#2B388E] shrink-0" />
          <span className="leading-snug font-medium">{toastMessage}</span>
          <button
            type="button"
            onClick={clearToast}
            className="ml-2 text-[#83828C] hover:text-[#F5F2EA] cursor-pointer"
            aria-label="Dismiss notification"
          >
            <X className="w-4 h-4" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
