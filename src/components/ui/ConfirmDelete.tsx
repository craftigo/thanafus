import React from 'react'
import { AlertTriangle } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { cn } from '@/utils/cn'

/**
 * One question before a deletion, and nothing else touched: the dialog names exactly
 * what goes, so a delete can never quietly take a neighbouring record with it.
 */
export const ConfirmDelete: React.FC<{
  open: boolean
  title: string
  what: string
  detail?: string
  confirmLabel?: string
  light?: boolean
  onCancel: () => void
  onConfirm: () => void
}> = ({ open, title, what, detail, confirmLabel = 'Delete', light, onCancel, onConfirm }) => (
  <Modal open={open} onClose={onCancel} title={title} light={light} maxWidth="max-w-md">
    <div className="space-y-4">
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#FF6B4A]" />
        <div className="space-y-1 text-sm">
          <p className="font-semibold">{what}</p>
          {detail && <p className="text-xs opacity-70">{detail}</p>}
          <p className="text-xs opacity-70">This cannot be undone.</p>
        </div>
      </div>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onCancel}
          className={cn(
            'w-full rounded-xl border px-4 py-2.5 text-xs font-bold cursor-pointer sm:w-auto',
            light ? 'border-[#0D0D0D]/15 hover:bg-[#0D0D0D]/5' : 'border-white/15 hover:bg-white/5',
          )}
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="w-full rounded-xl bg-[#E45231] px-4 py-2.5 text-xs font-extrabold text-white cursor-pointer hover:brightness-110 sm:w-auto"
        >
          {confirmLabel}
        </button>
      </div>
    </div>
  </Modal>
)
