import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Crop,
  Download,
  Eye,
  FlipHorizontal2,
  FlipVertical2,
  Frame,
  ImagePlus,
  Layers,
  Maximize2,
  Minimize2,
  Move,
  Palette,
  Plus,
  RotateCcw,
  RotateCw,
  Sliders,
  Sparkles,
  Trash2,
  Type,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { useFestStore } from '@/store/useFestStore'
import type { MediaFramePurpose, MediaFrameTemplate } from '@/types'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { cn } from '@/utils/cn'

interface ColorGrade {
  brightness: number // 50 - 160
  contrast: number // 50 - 160
  saturation: number // 0 - 200
  warmth: number // -50 to +50 (sepia / cool tint)
  hue: number // -180 to +180
  fade: number // 0 - 60 (matte lift)
  vignette: number // 0 - 85
  blur: number // 0 - 8
}

const DEFAULT_GRADE: ColorGrade = {
  brightness: 100,
  contrast: 100,
  saturation: 100,
  warmth: 0,
  hue: 0,
  fade: 0,
  vignette: 0,
  blur: 0,
}

const GRADE_PRESETS: { name: string; grade: ColorGrade }[] = [
  { name: 'Original', grade: DEFAULT_GRADE },
  {
    name: 'Warm Gold',
    grade: { brightness: 105, contrast: 108, saturation: 115, warmth: 24, hue: 0, fade: 8, vignette: 20, blur: 0 },
  },
  {
    name: 'Crisp Studio',
    grade: { brightness: 104, contrast: 116, saturation: 108, warmth: -8, hue: 0, fade: 0, vignette: 12, blur: 0 },
  },
  {
    name: 'Moody Fest',
    grade: { brightness: 94, contrast: 124, saturation: 92, warmth: 10, hue: -6, fade: 18, vignette: 42, blur: 0 },
  },
  {
    name: 'Vivid Color',
    grade: { brightness: 106, contrast: 114, saturation: 142, warmth: 6, hue: 0, fade: 0, vignette: 10, blur: 0 },
  },
  {
    name: 'B&W Classic',
    grade: { brightness: 102, contrast: 122, saturation: 0, warmth: 0, hue: 0, fade: 10, vignette: 30, blur: 0 },
  },
]

const FRAME_PURPOSES: MediaFramePurpose[] = [
  'Winner Poster',
  'Event Photo',
  'Story / Reel',
  'Stage Highlight',
  'General',
]

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

const HEIC_MIME = ['image/heic', 'image/heif', 'image/heic-sequence', 'image/heif-sequence']

function looksLikeHeic(file: File): boolean {
  const type = (file.type || '').toLowerCase()
  return HEIC_MIME.includes(type) || /\.(heic|heif)$/i.test(file.name || '')
}

function formatBytes(bytes: number): string {
  if (!bytes) return '0 KB'
  if (bytes < 1024 * 1024) return Math.max(1, Math.round(bytes / 1024)) + ' KB'
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
}

let heicDecoderPromise: Promise<void> | null = null

function loadHeicDecoder(): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject(new Error('no window'))
  if ((window as unknown as { heic2any?: unknown }).heic2any) return Promise.resolve()
  if (heicDecoderPromise) return heicDecoderPromise
  heicDecoderPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://cdn.jsdelivr.net/npm/heic2any@0.0.4/dist/heic2any.min.js'
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => {
      heicDecoderPromise = null
      reject(new Error('decoder failed to load'))
    }
    document.head.appendChild(script)
  })
  return heicDecoderPromise
}

async function decodeHeicToJpegDataUrl(file: File): Promise<string> {
  await loadHeicDecoder()
  const convert = (window as unknown as {
    heic2any?: (options: { blob: Blob; toType: string; quality?: number }) => Promise<Blob | Blob[]>
  }).heic2any
  if (typeof convert !== 'function') throw new Error('decoder unavailable')
  const converted = await convert({ blob: file, toType: 'image/jpeg', quality: 1 })
  const blob = Array.isArray(converted) ? converted[0] : converted
  if (!blob) throw new Error('conversion produced nothing')
  const jpegName = file.name.replace(/\.(heic|heif)$/i, '.jpg')
  return readFileAsDataUrl(new File([blob], jpegName, { type: 'image/jpeg' }))
}

export const MediaFrameStudio: React.FC<{ light: boolean }> = ({ light }) => {
  const mediaFrames = useFestStore((s) => s.mediaFrames)
  const mediaPosts = useFestStore((s) => s.mediaPosts)
  const addMediaFrame = useFestStore((s) => s.addMediaFrame)
  const deleteMediaFrame = useFestStore((s) => s.deleteMediaFrame)
  const addMediaPost = useFestStore((s) => s.addMediaPost)
  const toggleMediaPostStatus = useFestStore((s) => s.toggleMediaPostStatus)
  const deleteMediaPost = useFestStore((s) => s.deleteMediaPost)
  const showToast = useFestStore((s) => s.showToast)

  // Selected frame (null = No Frame, uses manual canvas size)
  const [selectedFrameId, setSelectedFrameId] = useState<string | null>(
    () => mediaFrames[0]?.id ?? null
  )
  const selectedFrame: MediaFrameTemplate | null = useMemo(
    () => mediaFrames.find((f) => f.id === selectedFrameId) ?? null,
    [mediaFrames, selectedFrameId]
  )

  // Add Frame Modal state
  const [showAddFrame, setShowAddFrame] = useState(false)
  const [newFrameName, setNewFrameName] = useState('')
  const [newFramePurpose, setNewFramePurpose] = useState<MediaFramePurpose>('Winner Poster')
  const [newFrameDataUrl, setNewFrameDataUrl] = useState('')
  const [newFrameWidth, setNewFrameWidth] = useState(1080)
  const [newFrameHeight, setNewFrameHeight] = useState(1080)

  // Canvas & Photo editor state
  const [photoSrc, setPhotoSrc] = useState<string>('')
  const [photoName, setPhotoName] = useState('')
  const [photoError, setPhotoError] = useState('')
  const [photoImg, setPhotoImg] = useState<HTMLImageElement | null>(null)
  const [frameImg, setFrameImg] = useState<HTMLImageElement | null>(null)
  const [customWidth, setCustomWidth] = useState(1080)
  const [customHeight, setCustomHeight] = useState(1080)

  // Transform / Crop / Zoom / Movement
  const [zoom, setZoom] = useState(1)
  const [offsetX, setOffsetX] = useState(0)
  const [offsetY, setOffsetY] = useState(0)
  const [rotation, setRotation] = useState(0)
  const [flipH, setFlipH] = useState(false)
  const [flipV, setFlipV] = useState(false)
  const [fitMode, setFitMode] = useState<'cover' | 'contain'>('cover')
  const [cropInset, setCropInset] = useState(0) // 0 - 15% inset margin
  const [bgColor, setBgColor] = useState('#111015')

  // Color Grading
  const [grade, setGrade] = useState<ColorGrade>(DEFAULT_GRADE)
  const [activeToolTab, setActiveToolTab] = useState<'crop' | 'grade' | 'text'>('crop')

  // Optional Poster Text Overlay
  const [postKind, setPostKind] = useState<'poster' | 'photo'>('poster')
  const [headline, setHeadline] = useState('')
  const [subtitle, setSubtitle] = useState('')
  const [textPos, setTextPos] = useState<'bottom' | 'top'>('bottom')
  const [textColor, setTextColor] = useState('#FFFFFF')
  const [saveTitle, setSaveTitle] = useState('')

  // Canvas dragging
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const dragStateRef = useRef<{ active: boolean; startX: number; startY: number; baseX: number; baseY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    baseX: 0,
    baseY: 0,
  })

  const canvasW = selectedFrame ? selectedFrame.width : customWidth
  const canvasH = selectedFrame ? selectedFrame.height : customHeight

  useEffect(() => {
    let cancelled = false
    if (!photoSrc) {
      setPhotoImg(null)
      return
    }
    loadImage(photoSrc)
      .then((img) => {
        if (!cancelled) setPhotoImg(img)
      })
      .catch(() => {
        if (!cancelled) showToast('Could not decode uploaded photo')
      })
    return () => {
      cancelled = true
    }
  }, [photoSrc, showToast])

  useEffect(() => {
    let cancelled = false
    if (!selectedFrame?.frameDataUrl) {
      setFrameImg(null)
      return
    }
    loadImage(selectedFrame.frameDataUrl)
      .then((img) => {
        if (!cancelled) setFrameImg(img)
      })
      .catch(() => {
        if (!cancelled) setFrameImg(null)
      })
    return () => {
      cancelled = true
    }
  }, [selectedFrame])

  const resetTransform = useCallback(() => {
    setZoom(1)
    setOffsetX(0)
    setOffsetY(0)
    setRotation(0)
    setFlipH(false)
    setFlipV(false)
    setCropInset(0)
  }, [])

  const renderComposite = useCallback(
    (targetCanvas: HTMLCanvasElement, w: number, h: number) => {
      const ctx = targetCanvas.getContext('2d')
      if (!ctx) return
      targetCanvas.width = w
      targetCanvas.height = h

      ctx.clearRect(0, 0, w, h)
      ctx.fillStyle = bgColor
      ctx.fillRect(0, 0, w, h)

      // Apply crop margin inset clip
      const insetX = (w * cropInset) / 100
      const insetY = (h * cropInset) / 100
      const drawW = Math.max(10, w - insetX * 2)
      const drawH = Math.max(10, h - insetY * 2)

      ctx.save()
      ctx.beginPath()
      ctx.rect(insetX, insetY, drawW, drawH)
      ctx.clip()

      if (photoImg) {
        const iw = photoImg.naturalWidth || photoImg.width
        const ih = photoImg.naturalHeight || photoImg.height
        const scaleBase =
          fitMode === 'cover'
            ? Math.max(drawW / iw, drawH / ih)
            : Math.min(drawW / iw, drawH / ih)
        const finalScale = scaleBase * zoom

        const filterParts = [
          `brightness(${grade.brightness}%)`,
          `contrast(${grade.contrast}%)`,
          `saturate(${grade.saturation}%)`,
          `hue-rotate(${grade.hue}deg)`,
        ]
        if (grade.warmth > 0) filterParts.push(`sepia(${grade.warmth}%)`)
        if (grade.blur > 0) filterParts.push(`blur(${grade.blur}px)`)

        ctx.save()
        ctx.filter = filterParts.join(' ')
        ctx.translate(w / 2 + offsetX, h / 2 + offsetY)
        ctx.rotate((rotation * Math.PI) / 180)
        ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1)
        ctx.drawImage(
          photoImg,
          (-iw * finalScale) / 2,
          (-ih * finalScale) / 2,
          iw * finalScale,
          ih * finalScale
        )
        ctx.restore()

        // Cool tint when warmth < 0
        if (grade.warmth < 0) {
          ctx.fillStyle = `rgba(56, 189, 248, ${Math.abs(grade.warmth) / 220})`
          ctx.fillRect(insetX, insetY, drawW, drawH)
        }

        // Matte fade overlay
        if (grade.fade > 0) {
          ctx.fillStyle = `rgba(245, 243, 250, ${grade.fade / 160})`
          ctx.fillRect(insetX, insetY, drawW, drawH)
        }

        // Vignette overlay
        if (grade.vignette > 0) {
          const grad = ctx.createRadialGradient(
            w / 2,
            h / 2,
            Math.min(w, h) * 0.25,
            w / 2,
            h / 2,
            Math.max(w, h) * 0.72
          )
          grad.addColorStop(0, 'rgba(0,0,0,0)')
          grad.addColorStop(1, `rgba(0,0,0,${grade.vignette / 100})`)
          ctx.fillStyle = grad
          ctx.fillRect(insetX, insetY, drawW, drawH)
        }
      } else {
        // Empty checkerboard hint
        ctx.fillStyle = 'rgba(196, 181, 253, 0.08)'
        ctx.fillRect(insetX, insetY, drawW, drawH)
      }

      ctx.restore()

      // Frame PNG overlay on top
      if (frameImg) {
        ctx.drawImage(frameImg, 0, 0, w, h)
      }

      // Optional Poster Text Overlay
      if (headline.trim() || subtitle.trim()) {
        const padX = Math.round(w * 0.06)
        const baseY = textPos === 'top' ? Math.round(h * 0.08) : Math.round(h * 0.88)
        ctx.save()
        ctx.textAlign = 'center'
        ctx.shadowColor = 'rgba(0,0,0,0.65)'
        ctx.shadowBlur = Math.max(8, Math.round(w * 0.015))
        ctx.fillStyle = textColor
        if (headline.trim()) {
          const hSize = Math.max(24, Math.round(w * 0.048))
          ctx.font = `700 ${hSize}px Inter, system-ui, sans-serif`
          ctx.fillText(headline.trim(), w / 2, baseY, w - padX * 2)
        }
        if (subtitle.trim()) {
          const sSize = Math.max(16, Math.round(w * 0.026))
          ctx.font = `500 ${sSize}px Inter, system-ui, sans-serif`
          ctx.globalAlpha = 0.9
          ctx.fillText(
            subtitle.trim(),
            w / 2,
            baseY + (textPos === 'top' ? Math.round(w * 0.042) : Math.round(w * 0.036)),
            w - padX * 2
          )
        }
        ctx.restore()
      }
    },
    [
      bgColor,
      cropInset,
      fitMode,
      flipH,
      flipV,
      frameImg,
      grade,
      headline,
      offsetX,
      offsetY,
      photoImg,
      rotation,
      subtitle,
      textColor,
      textPos,
      zoom,
    ]
  )

  useEffect(() => {
    if (!canvasRef.current) return
    renderComposite(canvasRef.current, canvasW, canvasH)
  }, [canvasW, canvasH, renderComposite])

  const handleFrameFileUpload = async (file: File | undefined) => {
    if (!file) return
    const dataUrl = await readFileAsDataUrl(file)
    setNewFrameDataUrl(dataUrl)
    try {
      const img = await loadImage(dataUrl)
      setNewFrameWidth(img.naturalWidth || 1080)
      setNewFrameHeight(img.naturalHeight || 1080)
      if (!newFrameName.trim()) {
        setNewFrameName(file.name.replace(/\.[^.]+$/, ''))
      }
    } catch {
      showToast('Invalid frame image file')
    }
  }

  const handleCreateFrame = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newFrameName.trim() || !newFrameDataUrl) {
      showToast('Enter FRAME NAME and upload a PNG frame first')
      return
    }
    const created = addMediaFrame({
      name: newFrameName.trim(),
      purpose: newFramePurpose,
      frameDataUrl: newFrameDataUrl,
      width: Math.max(200, Number(newFrameWidth) || 1080),
      height: Math.max(200, Number(newFrameHeight) || 1080),
    })
    setSelectedFrameId(created.id)
    setNewFrameName('')
    setNewFrameDataUrl('')
    setShowAddFrame(false)
  }

  const handlePhotoUpload = async (file: File | undefined) => {
    if (!file) return
    setPhotoError('')
    setPhotoName(file.name + ' · ' + formatBytes(file.size))
    try {
      let dataUrl = ''
      let decoded: HTMLImageElement | null = null
      try {
        dataUrl = await readFileAsDataUrl(file)
        decoded = await loadImage(dataUrl)
      } catch {
        if (!looksLikeHeic(file)) throw new Error('cannot decode this file')
        dataUrl = await decodeHeicToJpegDataUrl(file)
        decoded = await loadImage(dataUrl)
      }
      if (!decoded || !decoded.naturalWidth) throw new Error('empty image')
      setPhotoSrc(dataUrl)
      resetTransform()
      if (!saveTitle.trim()) {
        setSaveTitle(file.name.replace(/\.[^.]+$/, ''))
      }
    } catch {
      setPhotoSrc('')
      setPhotoError(
        looksLikeHeic(file)
          ? 'This browser could not open the HEIC photo "' + file.name + '". On the iPhone, choose it from Photo Library instead of Files, or share it as a JPEG.'
          : 'This browser could not open "' + file.name + '". Choose a photo or poster image (JPG, PNG, HEIC, WebP).'
      )
    }
  }
  const exportDataUrl = (mime: 'image/png' | 'image/jpeg', maxEdge?: number): string => {
    const out = document.createElement('canvas')
    let targetW = canvasW
    let targetH = canvasH
    if (maxEdge && Math.max(canvasW, canvasH) > maxEdge) {
      const ratio = maxEdge / Math.max(canvasW, canvasH)
      targetW = Math.round(canvasW * ratio)
      targetH = Math.round(canvasH * ratio)
    }
    renderComposite(out, targetW, targetH)
    return mime === 'image/jpeg' ? out.toDataURL('image/jpeg', 0.9) : out.toDataURL('image/png')
  }

  const handleDownload = (format: 'png' | 'jpg') => {
    if (!photoImg && !frameImg) {
      showToast('Upload a photo or select a frame first')
      return
    }
    const mime = format === 'jpg' ? 'image/jpeg' : 'image/png'
    const url = exportDataUrl(mime)
    const a = document.createElement('a')
    a.href = url
    const base = (saveTitle || headline || selectedFrame?.name || 'thanafus-media')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
    a.download = `${base}.${format}`
    a.click()
    showToast(`Downloaded ${format.toUpperCase()} (${canvasW}×${canvasH})`)
  }

  const handleSaveToFeed = (status: 'published' | 'draft') => {
    if (!photoImg && !frameImg) {
      showToast('Upload a photo or select a frame before saving')
      return
    }
    // Keep stored thumbnail crisp (up to 960px edge) so localStorage stays fast
    const dataUrl = exportDataUrl('image/jpeg', 960)
    addMediaPost({
      kind: postKind,
      title: saveTitle.trim() || headline.trim() || `${selectedFrame?.name || 'Custom'} ${postKind}`,
      subtitle: subtitle.trim() || undefined,
      frameId: selectedFrame?.id ?? null,
      frameName: selectedFrame?.name ?? 'No Frame',
      width: canvasW,
      height: canvasH,
      imageDataUrl: dataUrl,
      status,
    })
    setSaveTitle('')
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!photoImg) return
    e.currentTarget.setPointerCapture(e.pointerId)
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      baseX: offsetX,
      baseY: offsetY,
    }
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragStateRef.current.active || !canvasRef.current) return
    const rect = canvasRef.current.getBoundingClientRect()
    const scaleX = canvasW / Math.max(1, rect.width)
    const scaleY = canvasH / Math.max(1, rect.height)
    const dx = (e.clientX - dragStateRef.current.startX) * scaleX
    const dy = (e.clientY - dragStateRef.current.startY) * scaleY
    setOffsetX(Math.round(dragStateRef.current.baseX + dx))
    setOffsetY(Math.round(dragStateRef.current.baseY + dy))
  }

  const handlePointerUp = () => {
    dragStateRef.current.active = false
  }

  const card = cn('rounded-3xl p-5', light ? 'tf-card-light' : 'tf-card-dark')
  const muted = light ? 'text-zinc-500' : 'text-zinc-400'
  const inputCls = cn(
    'w-full rounded-xl border px-3 py-2 text-xs outline-none transition',
    light
      ? 'border-zinc-200 bg-white text-zinc-900 focus:border-violet-400'
      : 'border-white/10 bg-white/[0.04] text-zinc-100 focus:border-[#C4B5FD]'
  )

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-heading text-xl font-semibold tracking-tight flex items-center gap-2">
            <Frame className="w-5 h-5 text-[#C4B5FD]" />
            Multi-Frame &amp; Poster Studio
          </h2>
          <p className={cn('text-xs mt-0.5', muted)}>
            Save model frames with FRAME NAME &amp; size • Upload photo • Zoom, crop, move &amp; color grade
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAddFrame(true)}
            className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#C4B5FD] to-[#38BDF8] text-[#111015] px-4 py-2 text-xs font-semibold cursor-pointer shadow-sm hover:opacity-95 transition"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Frame
          </button>

          <label
            htmlFor="media-photo-input-top"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 py-2.5 text-xs font-semibold cursor-pointer transition border-white/15 bg-white/[0.05] hover:bg-white/[0.1]"
          >
            <Upload className="w-3.5 h-3.5 text-[#38BDF8]" />
            <span>{photoSrc ? 'Change Photo' : 'Upload Photo'}</span>
            <input
              id="media-photo-input-top"
              type="file"
              accept="image/*,.heic,.heif"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                void handlePhotoUpload(file)
              }}
            />
          </label>
        </div>
      </div>

      {/* Saved Model Frames Strip */}
      <div className={card}>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#C4B5FD]" />
            <span className="text-xs font-semibold">Saved Model Frames ({mediaFrames.length})</span>
            <span className={cn('text-[11px]', muted)}>
              Click any frame to apply it automatically onto your photo
            </span>
          </div>
          {selectedFrame && (
            <span className="rounded-full bg-[#C4B5FD]/15 text-[#C4B5FD] px-2.5 py-0.5 text-[11px] font-medium">
              Active: {selectedFrame.name} ({selectedFrame.width}×{selectedFrame.height})
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 gap-3">
          {/* No Frame Option */}
          <button
            type="button"
            onClick={() => setSelectedFrameId(null)}
            className={cn(
              'rounded-2xl border p-3 text-left transition cursor-pointer flex flex-col justify-between min-h-[104px]',
              selectedFrameId === null
                ? 'border-[#C4B5FD] bg-[#C4B5FD]/12'
                : light
                  ? 'border-zinc-200 hover:border-zinc-300'
                  : 'border-white/[0.08] hover:border-white/20'
            )}
          >
            <div className="w-8 h-8 rounded-xl bg-white/[0.06] flex items-center justify-center">
              <ImagePlus className="w-4 h-4 text-[#38BDF8]" />
            </div>
            <div className="mt-2">
              <p className="text-xs font-semibold truncate">No Frame</p>
              <p className={cn('text-[10px]', muted)}>
                {customWidth}×{customHeight}px
              </p>
            </div>
          </button>

          {mediaFrames.map((f) => {
            const active = selectedFrameId === f.id
            return (
              <div
                key={f.id}
                onClick={() => setSelectedFrameId(f.id)}
                className={cn(
                  'group relative rounded-2xl border p-2.5 text-left transition cursor-pointer flex flex-col justify-between min-h-[104px]',
                  active
                    ? 'border-[#C4B5FD] bg-[#C4B5FD]/12'
                    : light
                      ? 'border-zinc-200 hover:border-zinc-300'
                      : 'border-white/[0.08] hover:border-white/20'
                )}
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    deleteMediaFrame(f.id)
                    if (selectedFrameId === f.id) setSelectedFrameId(null)
                  }}
                  title="Delete frame"
                  className="opacity-0 group-hover:opacity-100 absolute top-2 right-2 w-6 h-6 rounded-full bg-black/70 text-rose-300 flex items-center justify-center transition cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
                <div className="h-14 rounded-xl bg-black/30 overflow-hidden flex items-center justify-center">
                  <img src={f.frameDataUrl} alt={f.name} className="max-h-full max-w-full object-contain" />
                </div>
                <div className="mt-2">
                  <p className="text-xs font-semibold truncate">{f.name}</p>
                  <p className={cn('text-[10px] truncate', muted)}>
                    {f.purpose} • {f.width}×{f.height}
                  </p>
                </div>
              </div>
            )
          })}

          {/* Quick + Add Frame tile */}
          <button
            type="button"
            onClick={() => setShowAddFrame(true)}
            className={cn(
              'rounded-2xl border border-dashed p-3 flex flex-col items-center justify-center gap-1.5 min-h-[104px] transition cursor-pointer',
              light
                ? 'border-zinc-300 text-zinc-500 hover:border-violet-400 hover:text-violet-600'
                : 'border-white/15 text-zinc-400 hover:border-[#C4B5FD]/60 hover:text-[#C4B5FD]'
            )}
          >
            <Plus className="w-5 h-5" />
            <span className="text-[11px] font-semibold">Add Frame</span>
          </button>
        </div>
      </div>

      {/* Main Editor Workspace: Canvas Preview + Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Live Interactive Canvas */}
        <div className={cn(card, 'lg:col-span-7 flex flex-col gap-4')}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold">Live Canvas</span>
              <span className={cn('rounded-full px-2.5 py-0.5 text-[11px] border', light ? 'border-zinc-200' : 'border-white/10')}>
                {canvasW} × {canvasH} px
              </span>
              <span className={cn('text-[11px]', muted)}>
                {photoImg ? 'Drag to move • Scroll wheel to zoom' : 'Upload a photo to begin'}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.35, Number((z - 0.1).toFixed(2))))}
                className={cn('p-1.5 rounded-lg border cursor-pointer', light ? 'border-zinc-200' : 'border-white/10 hover:bg-white/[0.06]')}
                title="Zoom Out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-[11px] font-mono w-11 text-center">{Math.round(zoom * 100)}%</span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(3.5, Number((z + 0.1).toFixed(2))))}
                className={cn('p-1.5 rounded-lg border cursor-pointer', light ? 'border-zinc-200' : 'border-white/10 hover:bg-white/[0.06]')}
                title="Zoom In"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={resetTransform}
                className={cn('px-2.5 py-1.5 rounded-lg border text-[11px] font-medium cursor-pointer', light ? 'border-zinc-200' : 'border-white/10 hover:bg-white/[0.06]')}
              >
                Reset
              </button>
            </div>
          </div>

          {photoSrc && (
            <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-2.5 py-1.5">
              <img src={photoSrc} alt="" className="h-9 w-9 rounded-lg object-cover" />
              <div className="min-w-0">
                <p className="truncate text-[11px] font-semibold">{photoName || 'Photo loaded'}</p>
                <p className={cn('text-[10px]', muted)}>On the canvas, drag to move, pinch or scroll to zoom</p>
              </div>
            </div>
          )}

          <div
            className={cn(
              'relative rounded-2xl border overflow-hidden flex items-center justify-center min-h-[380px] p-4',
              light ? 'bg-zinc-100 border-zinc-200' : 'bg-[#0D0C10] border-white/[0.08]'
            )}
          >
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onWheel={(e) => {
                if (!photoImg) return
                e.preventDefault()
                const delta = e.deltaY < 0 ? 0.08 : -0.08
                setZoom((z) => Math.min(3.5, Math.max(0.35, Number((z + delta).toFixed(2)))))
              }}
              className="max-h-[440px] max-w-full rounded-xl shadow-2xl cursor-grab active:cursor-grabbing touch-none"
            />
            {!photoImg && (
              <label
                htmlFor="media-photo-input"
                className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-6 py-8 text-center cursor-pointer active:bg-white/[0.04]"
              >
                <div className="w-14 h-14 rounded-2xl bg-[#C4B5FD]/15 border border-[#C4B5FD]/30 flex items-center justify-center">
                  <Upload className="w-6 h-6 text-[#C4B5FD]" />
                </div>
                <span className="text-sm font-semibold">Tap to choose a photo or poster image</span>
                <span className={cn('text-[11px] max-w-[300px]', muted)}>
                  Photo Library, Take Photo or Files. JPG, PNG, HEIC or WebP. Selected frame (
                  {selectedFrame ? selectedFrame.name : 'No Frame'}) will wrap automatically
                </span>
                {photoError && (
                  <span className="max-w-[320px] rounded-xl border border-red-400/40 bg-red-500/10 px-3 py-2 text-[11px] font-medium text-red-300">
                    {photoError}
                  </span>
                )}
                <input
                  id="media-photo-input"
                  type="file"
                  accept="image/*,.heic,.heif"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    e.target.value = ''
                    void handlePhotoUpload(file)
                  }}
                />
              </label>
            )}
          </div>

          {/* Export & Publish Row */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-1">
            <select
              value={postKind}
              onChange={(e) => setPostKind(e.target.value as 'poster' | 'photo')}
              className={cn(inputCls, 'sm:col-span-3')}
            >
              <option value="poster" className="text-black">Poster</option>
              <option value="photo" className="text-black">Event Photo</option>
            </select>
            <input
              type="text"
              value={saveTitle}
              onChange={(e) => setSaveTitle(e.target.value)}
              placeholder="Post title (e.g. Qira'ath Winner)"
              className={cn(inputCls, 'sm:col-span-5')}
            />
            <button
              type="button"
              onClick={() => handleSaveToFeed('published')}
              className="sm:col-span-4 rounded-xl bg-gradient-to-r from-[#C4B5FD] to-[#38BDF8] text-[#111015] px-4 py-2 text-xs font-semibold cursor-pointer flex items-center justify-center gap-1.5"
            >
              <Check className="w-3.5 h-3.5" />
              Save &amp; Publish
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/[0.06]">
            <button
              type="button"
              onClick={() => handleSaveToFeed('draft')}
              className={cn('rounded-xl border px-3.5 py-2 text-xs font-medium cursor-pointer', light ? 'border-zinc-200' : 'border-white/10 hover:bg-white/[0.05]')}
            >
              Save as Draft
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleDownload('png')}
                className={cn('rounded-xl border px-3.5 py-2 text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5', light ? 'border-zinc-200' : 'border-white/10 hover:bg-white/[0.06]')}
              >
                <Download className="w-3.5 h-3.5 text-[#6EE7B7]" />
                PNG
              </button>
              <button
                type="button"
                onClick={() => handleDownload('jpg')}
                className={cn('rounded-xl border px-3.5 py-2 text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5', light ? 'border-zinc-200' : 'border-white/10 hover:bg-white/[0.06]')}
              >
                <Download className="w-3.5 h-3.5 text-[#FCD34D]" />
                JPG
              </button>
            </div>
          </div>
        </div>

        {/* Right: Tool Tabs (Crop & Move / Color Grading / Text & Size) */}
        <div className={cn(card, 'lg:col-span-5 flex flex-col gap-4')}>
          <div className="grid grid-cols-3 gap-1.5 rounded-2xl p-1 bg-black/20">
            {[
              { id: 'crop', label: 'Crop & Move', icon: Crop },
              { id: 'grade', label: 'Color Grade', icon: Palette },
              { id: 'text', label: 'Text & Size', icon: Type },
            ].map((t) => {
              const Icon = t.icon
              const active = activeToolTab === t.id
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveToolTab(t.id as 'crop' | 'grade' | 'text')}
                  className={cn(
                    'rounded-xl py-2 px-2 text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer',
                    active ? 'bg-[#C4B5FD] text-[#111015]' : muted
                  )}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              )
            })}
          </div>

          {activeToolTab === 'crop' && (
            <div className="space-y-4">
              {/* Zoom Slider */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="font-medium flex items-center gap-1.5"><ZoomIn className="w-3.5 h-3.5 text-[#C4B5FD]" /> Zoom</span>
                  <span className="font-mono">{Math.round(zoom * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.35}
                  max={3.5}
                  step={0.05}
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  className="w-full accent-[#C4B5FD]"
                />
              </div>

              {/* Fit / Cover & Crop Inset */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setFitMode('cover')}
                  className={cn(
                    'rounded-xl border py-2 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer',
                    fitMode === 'cover' ? 'border-[#C4B5FD] bg-[#C4B5FD]/15 text-[#C4B5FD]' : 'border-white/10'
                  )}
                >
                  <Maximize2 className="w-3.5 h-3.5" /> Fill Frame
                </button>
                <button
                  type="button"
                  onClick={() => setFitMode('contain')}
                  className={cn(
                    'rounded-xl border py-2 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer',
                    fitMode === 'contain' ? 'border-[#C4B5FD] bg-[#C4B5FD]/15 text-[#C4B5FD]' : 'border-white/10'
                  )}
                >
                  <Minimize2 className="w-3.5 h-3.5" /> Fit Whole
                </button>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="font-medium">Crop Margin Inset</span>
                  <span className="font-mono">{cropInset}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={18}
                  step={1}
                  value={cropInset}
                  onChange={(e) => setCropInset(Number(e.target.value))}
                  className="w-full accent-[#38BDF8]"
                />
              </div>

              {/* Movement Nudge Pad */}
              <div className="rounded-2xl border border-white/[0.08] p-3 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium flex items-center gap-1.5"><Move className="w-3.5 h-3.5 text-[#38BDF8]" /> Fine Movement</span>
                  <button
                    type="button"
                    onClick={() => {
                      setOffsetX(0)
                      setOffsetY(0)
                    }}
                    className="text-[11px] text-[#C4B5FD] hover:underline cursor-pointer"
                  >
                    Center ({offsetX}, {offsetY})
                  </button>
                </div>
                <div className="flex items-center justify-center gap-2">
                  <button type="button" onClick={() => setOffsetX((v) => v - 20)} className="p-2 rounded-xl border border-white/10 hover:bg-white/[0.06] cursor-pointer"><ArrowLeft className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => setOffsetY((v) => v - 20)} className="p-2 rounded-xl border border-white/10 hover:bg-white/[0.06] cursor-pointer"><ArrowUp className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => setOffsetY((v) => v + 20)} className="p-2 rounded-xl border border-white/10 hover:bg-white/[0.06] cursor-pointer"><ArrowDown className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => setOffsetX((v) => v + 20)} className="p-2 rounded-xl border border-white/10 hover:bg-white/[0.06] cursor-pointer"><ArrowRight className="w-3.5 h-3.5" /></button>
                </div>
              </div>

              {/* Rotation & Flip */}
              <div className="space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="font-medium">Rotation</span>
                  <span className="font-mono">{rotation}°</span>
                </div>
                <input
                  type="range"
                  min={-180}
                  max={180}
                  step={1}
                  value={rotation}
                  onChange={(e) => setRotation(Number(e.target.value))}
                  className="w-full accent-[#C4B5FD]"
                />
                <div className="grid grid-cols-4 gap-2 pt-1">
                  <button type="button" onClick={() => setRotation((r) => r - 90)} className="rounded-xl border border-white/10 py-1.5 text-[11px] flex items-center justify-center gap-1 cursor-pointer"><RotateCcw className="w-3 h-3" /> -90°</button>
                  <button type="button" onClick={() => setRotation((r) => r + 90)} className="rounded-xl border border-white/10 py-1.5 text-[11px] flex items-center justify-center gap-1 cursor-pointer"><RotateCw className="w-3 h-3" /> +90°</button>
                  <button type="button" onClick={() => setFlipH((v) => !v)} className={cn('rounded-xl border py-1.5 text-[11px] flex items-center justify-center gap-1 cursor-pointer', flipH ? 'border-[#C4B5FD] bg-[#C4B5FD]/15' : 'border-white/10')}><FlipHorizontal2 className="w-3 h-3" /> Flip H</button>
                  <button type="button" onClick={() => setFlipV((v) => !v)} className={cn('rounded-xl border py-1.5 text-[11px] flex items-center justify-center gap-1 cursor-pointer', flipV ? 'border-[#C4B5FD] bg-[#C4B5FD]/15' : 'border-white/10')}><FlipVertical2 className="w-3 h-3" /> Flip V</button>
                </div>
              </div>
            </div>
          )}

          {activeToolTab === 'grade' && (
            <div className="space-y-3.5">
              {/* Presets */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold flex items-center gap-1.5"><Sparkles className="w-3.5 h-3.5 text-[#FCD34D]" /> Color Presets</span>
                  <button type="button" onClick={() => setGrade(DEFAULT_GRADE)} className="text-[11px] text-[#C4B5FD] hover:underline cursor-pointer">
                    Reset Grade
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {GRADE_PRESETS.map((p) => (
                    <button
                      key={p.name}
                      type="button"
                      onClick={() => setGrade(p.grade)}
                      className="rounded-xl border border-white/10 px-2 py-1.5 text-[11px] font-medium hover:border-[#C4B5FD]/60 cursor-pointer transition"
                    >
                      {p.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Grade Sliders */}
              {[
                { key: 'brightness', label: 'Brightness', min: 50, max: 160, unit: '%' },
                { key: 'contrast', label: 'Contrast', min: 50, max: 160, unit: '%' },
                { key: 'saturation', label: 'Saturation', min: 0, max: 200, unit: '%' },
                { key: 'warmth', label: 'Warmth / Cool', min: -50, max: 50, unit: '' },
                { key: 'hue', label: 'Hue / Tint', min: -180, max: 180, unit: '°' },
                { key: 'fade', label: 'Matte Fade', min: 0, max: 60, unit: '%' },
                { key: 'vignette', label: 'Vignette', min: 0, max: 85, unit: '%' },
                { key: 'blur', label: 'Softness / Blur', min: 0, max: 8, unit: 'px' },
              ].map((s) => (
                <div key={s.key} className="space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="font-medium flex items-center gap-1"><Sliders className="w-3 h-3 opacity-60" /> {s.label}</span>
                    <span className="font-mono">{grade[s.key as keyof ColorGrade]}{s.unit}</span>
                  </div>
                  <input
                    type="range"
                    min={s.min}
                    max={s.max}
                    step={1}
                    value={grade[s.key as keyof ColorGrade]}
                    onChange={(e) => setGrade((g) => ({ ...g, [s.key]: Number(e.target.value) }))}
                    className="w-full accent-[#C4B5FD]"
                  />
                </div>
              ))}
            </div>
          )}

          {activeToolTab === 'text' && (
            <div className="space-y-3.5">
              <div className="space-y-1.5">
                <label className="text-xs font-medium">Poster Headline (Optional)</label>
                <input
                  type="text"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  placeholder="e.g. CONGRATULATIONS • 1ST PRIZE"
                  className={inputCls}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium">Subtitle / College / Program</label>
                <input
                  type="text"
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="e.g. Darul Furqan Islamic Academy"
                  className={inputCls}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">Text Position</label>
                  <select
                    value={textPos}
                    onChange={(e) => setTextPos(e.target.value as 'top' | 'bottom')}
                    className={inputCls}
                  >
                    <option value="bottom" className="text-black">Bottom</option>
                    <option value="top" className="text-black">Top</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">Text Color</label>
                  <input
                    type="color"
                    value={textColor}
                    onChange={(e) => setTextColor(e.target.value)}
                    className="w-full h-9 rounded-xl border border-white/10 bg-transparent cursor-pointer"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-white/[0.08] space-y-2">
                <label className="text-xs font-medium block">
                  Canvas Size {selectedFrame ? `(Locked to "${selectedFrame.name}")` : '(No Frame Custom Size)'}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className={cn('text-[10px]', muted)}>Width (px)</span>
                    <input
                      type="number"
                      min={200}
                      max={4000}
                      disabled={Boolean(selectedFrame)}
                      value={canvasW}
                      onChange={(e) => setCustomWidth(Math.max(200, Number(e.target.value) || 1080))}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <span className={cn('text-[10px]', muted)}>Height (px)</span>
                    <input
                      type="number"
                      min={200}
                      max={4000}
                      disabled={Boolean(selectedFrame)}
                      value={canvasH}
                      onChange={(e) => setCustomHeight(Math.max(200, Number(e.target.value) || 1080))}
                      className={inputCls}
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <span className={cn('text-[10px]', muted)}>Canvas Background Fill</span>
                  <input
                    type="color"
                    value={bgColor}
                    onChange={(e) => setBgColor(e.target.value)}
                    className="w-full h-8 rounded-xl border border-white/10 bg-transparent cursor-pointer"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Saved Posters & Framed Photos Feed */}
      <div className={card}>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-heading text-base font-semibold">Saved Posters &amp; Framed Photos ({mediaPosts.length})</h3>
            <p className={cn('text-[11px]', muted)}>Publish, download, or manage your studio uploads</p>
          </div>
        </div>

        {mediaPosts.length === 0 ? (
          <p className={cn('text-xs py-6 text-center', muted)}>
            No saved posters or framed photos yet. Upload a photo above and click &ldquo;Save &amp; Publish&rdquo;.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {mediaPosts.map((post) => (
              <div
                key={post.id}
                className={cn(
                  'rounded-2xl border overflow-hidden flex flex-col',
                  light ? 'border-zinc-200 bg-white' : 'border-white/[0.08] bg-white/[0.02]'
                )}
              >
                <div className="aspect-square bg-black/40 overflow-hidden flex items-center justify-center">
                  <img src={post.imageDataUrl} alt={post.title} className="w-full h-full object-cover" />
                </div>
                <div className="p-3.5 space-y-2 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-[#C4B5FD]">
                        {post.kind}
                      </span>
                      <StatusBadge label={post.status} variant={post.status === 'published' ? 'green' : 'gold'} />
                    </div>
                    <h4 className="font-semibold text-xs mt-1 truncate">{post.title}</h4>
                    <p className={cn('text-[10px] truncate', muted)}>
                      {post.frameName} • {post.width}×{post.height}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-white/[0.06]">
                    <button
                      type="button"
                      onClick={() => toggleMediaPostStatus(post.id)}
                      className="rounded-lg border border-white/10 px-2 py-1 text-[10px] font-medium hover:bg-white/[0.06] cursor-pointer inline-flex items-center gap-1"
                    >
                      <Eye className="w-3 h-3" />
                      {post.status === 'published' ? 'Set Draft' : 'Publish'}
                    </button>
                    <div className="flex items-center gap-1">
                      <a
                        href={post.imageDataUrl}
                        download={`${post.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.jpg`}
                        className="p-1.5 rounded-lg border border-white/10 hover:bg-white/[0.06]"
                        title="Download"
                      >
                        <Download className="w-3 h-3 text-[#6EE7B7]" />
                      </a>
                      <button
                        type="button"
                        onClick={() => deleteMediaPost(post.id)}
                        className="p-1.5 rounded-lg border border-white/10 hover:bg-rose-500/20 text-rose-300 cursor-pointer"
                        title="Delete"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add Model Frame Modal */}
      {showAddFrame && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateFrame}
            className={cn(
              'w-full max-w-md rounded-3xl border p-6 space-y-4 shadow-2xl',
              light ? 'bg-white border-zinc-200 text-zinc-900' : 'bg-[#17161B] border-white/15 text-zinc-100'
            )}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-heading text-lg font-semibold">Add Model Frame</h3>
              <button
                type="button"
                onClick={() => setShowAddFrame(false)}
                className="p-1.5 rounded-full hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold">FRAME NAME *</label>
              <input
                type="text"
                required
                value={newFrameName}
                onChange={(e) => setNewFrameName(e.target.value)}
                placeholder="e.g. Winner Poster 1:1 or Stage Photo 4:5"
                className={inputCls}
              />
              <p className={cn('text-[10px]', muted)}>
                Helps the team know what this frame is used for
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold">Purpose / Category</label>
              <select
                value={newFramePurpose}
                onChange={(e) => setNewFramePurpose(e.target.value as MediaFramePurpose)}
                className={inputCls}
              >
                {FRAME_PURPOSES.map((p) => (
                  <option key={p} value={p} className="text-black">
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold">Upload Frame PNG (Transparent Overlay) *</label>
              <label className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#C4B5FD]/50 p-4 cursor-pointer hover:bg-[#C4B5FD]/5 transition">
                {newFrameDataUrl ? (
                  <img src={newFrameDataUrl} alt="Preview" className="max-h-28 object-contain" />
                ) : (
                  <>
                    <Upload className="w-5 h-5 text-[#C4B5FD] mb-1" />
                    <span className="text-xs font-medium">Choose PNG frame file</span>
                  </>
                )}
                <input
                  type="file"
                  accept="image/png,image/*"
                  className="hidden"
                  onChange={(e) => handleFrameFileUpload(e.target.files?.[0])}
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-medium">Detected Width (px)</label>
                <input
                  type="number"
                  min={200}
                  max={4000}
                  value={newFrameWidth}
                  onChange={(e) => setNewFrameWidth(Number(e.target.value) || 1080)}
                  className={inputCls}
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-medium">Detected Height (px)</label>
                <input
                  type="number"
                  min={200}
                  max={4000}
                  value={newFrameHeight}
                  onChange={(e) => setNewFrameHeight(Number(e.target.value) || 1080)}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddFrame(false)}
                className="rounded-xl border border-white/15 px-4 py-2 text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-gradient-to-r from-[#C4B5FD] to-[#38BDF8] text-[#111015] px-5 py-2 text-xs font-semibold cursor-pointer"
              >
                Save Frame
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
