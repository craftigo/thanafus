import React from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { X } from 'lucide-react'
import { cn } from '@/utils/cn'

interface ModalProps {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: string
  children: React.ReactNode
  /** Optional action row pinned below the body. */
  footer?: React.ReactNode
  maxWidth?: string
  light?: boolean
  /**
   * On a phone the panel becomes a full-height sheet with a pinned header and
   * footer, instead of a small box with the whole panel scrolling.
   */
  sheetOnMobile?: boolean
}

export const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  maxWidth = 'max-w-2xl',
  light = false,
  sheetOnMobile = false,
}) => {
  return (
    <AnimatePresence>
      {open && (
        <div
          className={cn(
            'fixed inset-0 z-[80] flex justify-center',
            sheetOnMobile ? 'items-end p-0 sm:items-center sm:p-4' : 'items-center p-4',
          )}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/65 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            role="dialog"
            aria-modal="true"
            className={cn(
              'relative z-10 flex w-full flex-col border backdrop-blur-xl',
              sheetOnMobile
                ? 'h-[100dvh] max-h-[100dvh] rounded-none p-0 sm:h-auto sm:max-h-[90vh] sm:rounded-2xl sm:p-6'
                : 'max-h-[90vh] rounded-2xl p-6',
              maxWidth,
              light
                ? 'bg-[#f3f1ec] text-[#1c1b1f] border-[#1c1b1f]/12 shadow-2xl'
                : 'bg-[#18161d] text-[#f4f3f6] border-white/[0.1] shadow-[0_24px_80px_-16px_rgba(0,0,0,0.85)]',
            )}
          >
            <div
              className={cn(
                'flex shrink-0 items-start justify-between gap-4 border-b border-current/10 pb-4',
                sheetOnMobile && 'px-4 pt-4 sm:px-0 sm:pt-0',
              )}
            >
              <div>
                <h3 className="font-heading text-lg font-semibold">{title}</h3>
                {subtitle && <p className="text-xs opacity-70 mt-0.5">{subtitle}</p>}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1.5 opacity-70 hover:opacity-100 hover:bg-current/10 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className={cn('min-h-0 flex-1 overflow-y-auto pt-4', sheetOnMobile && 'px-4 pb-4 sm:px-0')}>
              {children}
            </div>
            {footer && (
              <div
                className={cn(
                  'shrink-0 border-current/10 pt-4',
                  sheetOnMobile && 'border-t px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:border-0 sm:px-0 sm:pb-0 sm:pt-4',
                )}
              >
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
