import React, { useEffect, useRef, useState } from 'react'
import { Check, Minus, Plus, RotateCcw, X } from 'lucide-react'
import { cn } from '@/utils/cn'

/**
 * Square cropper for a member photo.
 *
 * The picture is shown in a square window, dragged to position it and zoomed
 * with the slider. Saving draws exactly what the square shows into a
 * 512 x 512 JPEG, so every stored photo has the same shape and size.
 */
interface PhotoCropperProps {
  file: File | null
  light?: boolean
  onCancel: () => void
  onDone: (dataUrl: string) => void
}

const VIEW = 264
const OUTPUT = 512
const ZOOM_MIN = 1
const ZOOM_MAX = 3
const ZOOM_STEP = 0.25

export const PhotoCropper: React.FC<PhotoCropperProps> = ({ file, light = false, onCancel, onDone }) => {
  const [src, setSrc] = useState('')
  const [natural, setNatural] = useState({ w: 0, h: 0 })
  const [zoom, setZoom] = useState(1)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [saving, setSaving] = useState(false)
  const imgRef = useRef<HTMLImageElement | null>(null)
  const dragRef = useRef<{ px: number; py: number; ox: number; oy: number } | null>(null)

  useEffect(() => {
    if (!file) return
    const url = URL.createObjectURL(file)
    setSrc(url)
    setNatural({ w: 0, h: 0 })
    setZoom(1)
    setOffset({ x: 0, y: 0 })
    return () => URL.revokeObjectURL(url)
  }, [file])

  const baseScale = natural.w && natural.h ? VIEW / Math.min(natural.w, natural.h) : 1
  const scale = baseScale * zoom

  const clampOffset = (next: { x: number; y: number }, atScale = scale) => {
    const maxX = Math.max(0, (natural.w * atScale - VIEW) / 2)
    const maxY = Math.max(0, (natural.h * atScale - VIEW) / 2)
    return {
      x: Math.min(maxX, Math.max(-maxX, next.x)),
      y: Math.min(maxY, Math.max(-maxY, next.y)),
    }
  }

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    dragRef.current = { px: e.clientX, py: e.clientY, ox: offset.x, oy: offset.y }
  }

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (!drag) return
    setOffset(clampOffset({ x: drag.ox + (e.clientX - drag.px), y: drag.oy + (e.clientY - drag.py) }))
  }

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current) {
      dragRef.current = null
      if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId)
    }
  }

  const resetPosition = () => {
    setZoom(ZOOM_MIN)
    setOffset({ x: 0, y: 0 })
  }

  const isCentred = zoom === ZOOM_MIN && offset.x === 0 && offset.y === 0

  const onZoom = (value: number) => {
    const next = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Number(value.toFixed(2))))
    setZoom(next)
    setOffset((current) => clampOffset(current, baseScale * next))
  }

  const save = () => {
    const img = imgRef.current
    if (!img || !natural.w) return
    setSaving(true)
    const canvas = document.createElement('canvas')
    canvas.width = OUTPUT
    canvas.height = OUTPUT
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      setSaving(false)
      return
    }
    const side = VIEW / scale
    const sourceX = (natural.w * scale / 2 - VIEW / 2 - offset.x) / scale
    const sourceY = (natural.h * scale / 2 - VIEW / 2 - offset.y) / scale
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, sourceX, sourceY, side, side, 0, 0, OUTPUT, OUTPUT)
    const dataUrl = canvas.toDataURL('image/jpeg', 0.86)
    setSaving(false)
    onDone(dataUrl)
  }

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={onCancel} />
      <div
        className={cn(
          'relative w-full max-w-sm rounded-2xl border p-5 space-y-4',
          light ? 'bg-white border-[#0D0D0D]/12 text-[#0D0D0D]' : 'bg-[#0B1430] border-[#38BDF8]/25 text-[#F5F2EA]',
        )}
        role="dialog"
        aria-label="Crop profile photo"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-heading text-sm font-bold">Crop the photo</h3>
            <p className="text-[11px] opacity-70 mt-1">Drag to move it, use the buttons to zoom, or Centre to start again.</p>
          </div>
          <button type="button" onClick={onCancel} className="p-1 rounded-lg hover:bg-white/10 cursor-pointer" aria-label="Close cropper">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex justify-center">
          <div
            className="relative overflow-hidden rounded-2xl bg-black touch-none select-none"
            style={{ width: VIEW, height: VIEW }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
          >
            {src ? (
              <img
                ref={imgRef}
                src={src}
                alt="Photo to crop"
                draggable={false}
                onLoad={(e) => setNatural({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
                style={{
                  position: 'absolute',
                  left: '50%',
                  top: '50%',
                  width: natural.w ? natural.w * scale : undefined,
                  height: natural.h ? natural.h * scale : undefined,
                  transform: `translate(-50%, -50%) translate(${offset.x}px, ${offset.y}px)`,
                  pointerEvents: 'none',
                  userSelect: 'none',
                }}
              />
            ) : null}
            <div className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-white/45" />
            <div className="pointer-events-none absolute inset-0 border border-white/10" />
          </div>
        </div>

        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onZoom(zoom - ZOOM_STEP)}
            disabled={zoom <= ZOOM_MIN}
            aria-label="Zoom out"
            className="inline-flex items-center justify-center w-12 h-12 rounded-xl border border-current/25 text-base font-bold cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
          >
            <Minus className="w-5 h-5" />
          </button>
          <span className="min-w-[54px] text-center text-xs font-semibold tabular-nums opacity-80" aria-live="polite">
            {zoom.toFixed(2).replace(/0$/, '')}x
          </span>
          <button
            type="button"
            onClick={() => onZoom(zoom + ZOOM_STEP)}
            disabled={zoom >= ZOOM_MAX}
            aria-label="Zoom in"
            className="inline-flex items-center justify-center w-12 h-12 rounded-xl border border-current/25 text-base font-bold cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
          >
            <Plus className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={resetPosition}
            disabled={isCentred}
            aria-label="Centre the photo and reset the zoom"
            className="inline-flex items-center justify-center gap-1.5 h-12 px-3 rounded-xl border border-current/25 text-xs font-semibold cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
          >
            <RotateCcw className="w-4 h-4" />
            Centre
          </button>
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-current/20 px-4 py-2 text-xs font-semibold cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={save}
            disabled={!natural.w || saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#38BDF8] text-[#090D1F] px-4 py-2 text-xs font-extrabold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Check className="w-3.5 h-3.5" /> Use this photo
          </button>
        </div>
      </div>
    </div>
  )
}
