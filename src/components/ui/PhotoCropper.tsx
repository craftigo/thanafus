import React, { useEffect, useRef, useState } from 'react'
import { Check, Loader2, RotateCcw, X } from 'lucide-react'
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
    <div className="fixed inset-0 z-[90] flex items-end justify-center p-0 sm:items-center sm:p-4">
      <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={onCancel} />
      <div
        className={cn(
          'relative max-h-[100dvh] w-full space-y-4 overflow-y-auto rounded-t-2xl border-2 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:max-w-sm sm:rounded-2xl',
          light ? 'bg-white border-[#231F20]/15 text-[#231F20]' : 'bg-[#161616] border-[#F5A21F]/60 text-[#F5F2EA]',
        )}
        role="dialog"
        aria-label="Crop profile photo"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.22em] text-[#2B388E]">Profile photo</p>
            <h3 className="mt-1 font-heading text-base font-extrabold">Crop the photo</h3>
            <p className="mt-1 text-[11px] leading-relaxed opacity-65">
              Drag the photo to move it, slide to zoom, or Centre to start again. What the square shows is what gets
              saved.
            </p>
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
                  // Tailwind's base styles cap images at 100% width; without this
                  // the photo would be squashed to the window and zoom would
                  // stretch it instead of scaling it evenly.
                  maxWidth: 'none',
                  maxHeight: 'none',
                  transform: `translate(-50%, -50%) translate(${offset.x}px, ${offset.y}px)`,
                  pointerEvents: 'none',
                  userSelect: 'none',
                }}
              />
            ) : null}
            <div className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-[#F5A21F]/60" />
            <div className="pointer-events-none absolute inset-0 border border-white/10" />
            {/* A phone photo can be many megabytes; the browser takes a moment to decode it
                before the square can be drawn. Say so instead of showing an empty box. */}
            {!natural.w && (
              <div className="absolute inset-0 grid place-items-center bg-black/55">
                <p className="flex items-center gap-2 text-[11px] font-bold text-[#F5F2EA]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Preparing photo...
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <input
            type="range"
            min={ZOOM_MIN}
            max={ZOOM_MAX}
            step={0.01}
            value={zoom}
            onChange={(e) => onZoom(Number(e.target.value))}
            aria-label="Zoom"
            className="flex-1 min-w-0 h-11 accent-[#2B388E] cursor-pointer"
          />
          <span className="w-10 shrink-0 text-center text-[11px] font-semibold tabular-nums opacity-80" aria-live="polite">
            {zoom.toFixed(2).replace(/0$/, '')}x
          </span>
          <button
            type="button"
            onClick={resetPosition}
            disabled={isCentred}
            aria-label="Centre the photo and reset the zoom"
            className="inline-flex shrink-0 items-center justify-center gap-1.5 h-11 px-3 rounded-xl border border-current/25 text-xs font-semibold cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
          >
            <RotateCcw className="w-4 h-4" />
            Centre
          </button>
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-current/10 pt-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            className="w-full rounded-2xl border border-current/20 px-4 py-3 text-sm font-bold transition hover:bg-current/5 cursor-pointer sm:w-auto sm:py-2.5 sm:text-xs"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={save}
            disabled={!natural.w || saving}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-2xl bg-[#F5A21F] px-4 py-3 text-sm font-extrabold text-[#231F20] transition hover:brightness-105 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed sm:w-auto sm:py-2.5 sm:text-xs"
          >
            <Check className="w-4 h-4" /> Use this photo
          </button>
        </div>
      </div>
    </div>
  )
}
