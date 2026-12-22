import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import jsQR from 'jsqr'
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BarChart3,
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  FileCheck2,
  Image as ImageIcon,
  Medal,
  Printer,
  QrCode,
  Search,
  Sparkles,
  TrendingUp,
  Trophy,
  Upload,
  User,
  Users,
  X,
} from 'lucide-react'
import { useFestStore } from '@/store/useFestStore'
import { cn } from '@/utils/cn'
import {
  generateCertificateDataUrl,
  generateIdCardDataUrl,
  generateQrDataUrl,
  generateWinnerPosterDataUrl,
  triggerPngDownload,
  type AchievementAssetPayload,
  type CandidateAssetPayload,
} from '@/utils/candidateDownloads'

type DashboardTab = 'overview' | 'registrations' | 'scores'

function extractChestNumber(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) return ''

  try {
    const parsed = JSON.parse(trimmed)
    if (parsed && typeof parsed.chestNumber === 'string') {
      return parsed.chestNumber.trim().toUpperCase()
    }
  } catch {
    // Not JSON
  }

  try {
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      const url = new URL(trimmed)
      const qChest = url.searchParams.get('chest')
      if (qChest) return qChest.trim().toUpperCase()
      const segments = url.pathname.split('/').filter(Boolean)
      const candIdx = segments.findIndex((s) => s.toLowerCase() === 'candidate')
      if (candIdx >= 0 && segments[candIdx + 1]) {
        return decodeURIComponent(segments[candIdx + 1]).trim().toUpperCase()
      }
    }
  } catch {
    // Not URL
  }

  return trimmed.toUpperCase()
}

export const CandidatePage: React.FC = () => {
  const { chestNo: paramChestNo } = useParams<{ chestNo?: string }>()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()

  const participants = useFestStore((s) => s.participants)
  const colleges = useFestStore((s) => s.colleges)
  const events = useFestStore((s) => s.events)
  const venues = useFestStore((s) => s.venues)
  const registrations = useFestStore((s) => s.registrations)
  const scores = useFestStore((s) => s.scores)
  const showToast = useFestStore((s) => s.showToast)

  const [queryInput, setQueryInput] = useState('')
  const [activeChest, setActiveChest] = useState<string>(() => {
    const initial = paramChestNo || searchParams.get('chest') || ''
    return initial.trim().toUpperCase()
  })
  const [searchError, setSearchError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<DashboardTab>('overview')

  // QR Display & Asset Previews
  const [qrDataUrl, setQrDataUrl] = useState<string>('')
  const [previewModal, setPreviewModal] = useState<{
    title: string
    dataUrl: string
    filename: string
  } | null>(null)
  const [generatingAsset, setGeneratingAsset] = useState(false)

  // QR Scanner Modal State
  const [scannerOpen, setScannerOpen] = useState(false)
  const [scannerError, setScannerError] = useState<string | null>(null)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const rafRef = useRef<number | null>(null)

  useEffect(() => {
    const incoming = (paramChestNo || searchParams.get('chest') || '').trim().toUpperCase()
    if (incoming) {
      setActiveChest(incoming)
      setQueryInput(incoming)
    }
  }, [paramChestNo, searchParams])

  const candidate = useMemo(() => {
    if (!activeChest) return undefined
    return participants.find((p) => p.chestNumber.trim().toUpperCase() === activeChest)
  }, [participants, activeChest])

  const college = useMemo(() => {
    if (!candidate) return undefined
    return colleges.find((c) => c.id === candidate.collegeId)
  }, [colleges, candidate])

  // The public view of the payload carries no photos any more, so the one student this
  // page shows is read on its own when the page opens.
  const ensurePhotoForParticipant = useFestStore((s) => s.ensurePhotoForParticipant)
  const candidateId = candidate?.id
  useEffect(() => {
    if (!candidateId) return
    void ensurePhotoForParticipant(candidateId)
  }, [candidateId, ensurePhotoForParticipant])

  const profileUrl = useMemo(() => {
    if (!candidate) return ''
    return `${window.location.origin}/candidate/${encodeURIComponent(candidate.chestNumber)}`
  }, [candidate])

  useEffect(() => {
    let cancelled = false
    if (!candidate || !profileUrl) {
      setQrDataUrl('')
      return
    }
    generateQrDataUrl(profileUrl, '#111015').then((url) => {
      if (!cancelled) setQrDataUrl(url)
    })
    return () => {
      cancelled = true
    }
  }, [candidate, profileUrl])

  // Candidate Registrations & Scores
  const candidateRegistrations = useMemo(() => {
    if (!candidate) return []
    return registrations.filter((r) => r.participantIds.includes(candidate.id))
  }, [registrations, candidate])

  const candidateScores = useMemo(() => {
    if (!candidate) return []
    const regIds = new Set(candidateRegistrations.map((r) => r.id))
    return scores.filter((sc) => regIds.has(sc.registrationId) && sc.status === 'published')
  }, [scores, candidateRegistrations, candidate])

  const stats = useMemo(() => {
    const totalRegs = candidateRegistrations.length
    const approvedRegs = candidateRegistrations.filter((r) => r.status === 'approved').length
    const pendingRegs = candidateRegistrations.filter((r) => r.status === 'pending').length
    const totalScores = candidateScores.length
    const totalPoints =
      candidateScores.reduce((acc, s) => acc + (s.pointsAwarded || 0), 0) ||
      candidate?.individualPoints ||
      0
    const avgScore =
      totalScores > 0
        ? (candidateScores.reduce((acc, s) => acc + (s.totalScore || 0), 0) / totalScores).toFixed(1)
        : '0.0'
    const firstPlace = candidateScores.filter((s) => s.position === 1).length
    const secondPlace = candidateScores.filter((s) => s.position === 2).length
    const thirdPlace = candidateScores.filter((s) => s.position === 3).length

    return {
      totalRegs,
      approvedRegs,
      pendingRegs,
      totalScores,
      totalPoints,
      avgScore,
      firstPlace,
      secondPlace,
      thirdPlace,
    }
  }, [candidateRegistrations, candidateScores, candidate])

  const prizeScores = useMemo(
    () => candidateScores.filter((s) => s.position === 1 || s.position === 2 || s.position === 3 || Boolean(s.grade)),
    [candidateScores]
  )

  const handleLookup = (rawChest: string) => {
    const normalized = extractChestNumber(rawChest)
    if (!normalized) {
      setSearchError('Please enter a valid chest number.')
      return
    }
    const found = participants.find((p) => p.chestNumber.trim().toUpperCase() === normalized)
    if (!found) {
      setSearchError(`No candidate found with chest number "${normalized}".`)
      return
    }
    setSearchError(null)
    setActiveChest(normalized)
    setActiveTab('overview')
    navigate(`/candidate/${encodeURIComponent(found.chestNumber)}`, { replace: true })
  }

  const handleBackToSearch = () => {
    setActiveChest('')
    setQueryInput('')
    setSearchError(null)
    navigate('/candidate', { replace: true })
  }

  // Camera QR Scanner lifecycle
  const stopCamera = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
  }

  useEffect(() => {
    if (!scannerOpen) {
      stopCamera()
      return
    }

    let cancelled = false
    setScannerError(null)

    const startCamera = async () => {
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          setScannerError('Camera access is not supported in this browser. Use "Upload QR Image" below.')
          return
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        })
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          await videoRef.current.play()
        }

        const scanFrame = () => {
          if (cancelled) return
          const video = videoRef.current
          const canvas = canvasRef.current
          if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
            canvas.width = video.videoWidth
            canvas.height = video.videoHeight
            const ctx = canvas.getContext('2d')
            if (ctx) {
              ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
              const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
              const code = jsQR(imageData.data, imageData.width, imageData.height, {
                inversionAttempts: 'dontInvert',
              })
              if (code?.data) {
                setScannerOpen(false)
                stopCamera()
                handleLookup(code.data)
                return
              }
            }
          }
          rafRef.current = requestAnimationFrame(scanFrame)
        }
        rafRef.current = requestAnimationFrame(scanFrame)
      } catch {
        setScannerError('Unable to access camera. Allow camera permissions or upload a QR image below.')
      }
    }

    startCamera()
    return () => {
      cancelled = true
      stopCamera()
    }
  }, [scannerOpen])

  const handleQrImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        const canvas = document.createElement('canvas')
        canvas.width = img.width
        canvas.height = img.height
        const ctx = canvas.getContext('2d')
        if (!ctx) return
        ctx.drawImage(img, 0, 0)
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
        const code = jsQR(imageData.data, imageData.width, imageData.height)
        if (code?.data) {
          setScannerOpen(false)
          stopCamera()
          handleLookup(code.data)
        } else {
          setScannerError('Could not detect a valid QR code in that image.')
        }
      }
      img.src = String(reader.result)
    }
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  // Asset generators
  const baseAssetPayload = (): CandidateAssetPayload | null => {
    if (!candidate) return null
    return {
      chestNumber: candidate.chestNumber,
      fullName: candidate.fullName,
      collegeName: college?.name || 'CDIC Affiliated College',
      ageCategory: candidate.ageCategory,
      course: candidate.course,
      profileUrl,
    }
  }

  const handleOpenIdCard = async () => {
    const base = baseAssetPayload()
    if (!base) return
    setGeneratingAsset(true)
    try {
      const dataUrl = await generateIdCardDataUrl(base)
      setPreviewModal({
        title: `Official ID Card — ${base.chestNumber}`,
        dataUrl,
        filename: `THANAFUS-ID-${base.chestNumber}.png`,
      })
    } finally {
      setGeneratingAsset(false)
    }
  }

  const handleOpenAchievementAsset = async (
    scoreId: string,
    kind: 'poster' | 'certificate'
  ) => {
    const base = baseAssetPayload()
    const sc = candidateScores.find((item) => item.id === scoreId)
    if (!base || !sc) return
    const ev = events.find((e) => e.id === sc.eventId)
    const payload: AchievementAssetPayload = {
      ...base,
      eventCode: ev?.code || 'TF-ITEM',
      eventTitle: ev?.title || 'Competition Program',
      position: sc.position,
      grade: sc.grade,
      pointsAwarded: sc.pointsAwarded,
      totalScore: sc.totalScore,
      verificationCode: `TF7-${base.chestNumber}-${ev?.code || '00'}`,
    }

    setGeneratingAsset(true)
    try {
      const dataUrl =
        kind === 'poster'
          ? await generateWinnerPosterDataUrl(payload)
          : await generateCertificateDataUrl(payload)
      setPreviewModal({
        title:
          kind === 'poster'
            ? `Winner Poster — ${payload.eventTitle}`
            : `Certificate of Merit — ${payload.eventTitle}`,
        dataUrl,
        filename:
          kind === 'poster'
            ? `THANAFUS-Poster-${base.chestNumber}-${payload.eventCode}.png`
            : `THANAFUS-Certificate-${base.chestNumber}-${payload.eventCode}.png`,
      })
    } finally {
      setGeneratingAsset(false)
    }
  }

  // =========================================================================
  // VIEW 1: ENTER CHEST NO. & SCAN QR CODE (Matches Screenshot 1)
  // =========================================================================
  if (!candidate) {
    return (
      <section className="relative min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-12 overflow-hidden bg-[#131216]">
        {/* Subtle cosmic orbital grid backdrop */}
        <div
          className="pointer-events-none absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              'radial-gradient(rgba(56, 189, 248, 0.28) 1px, transparent 1px)',
            backgroundSize: '36px 36px',
          }}
        />
        <div className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[560px] h-[560px] rounded-full bg-[#1D9FD8]/10 blur-3xl" />

        <div className="relative w-full max-w-[460px] rounded-3xl border border-white/10 bg-[#17161B]/95 shadow-2xl p-7 sm:p-10 text-center space-y-6">
          <div className="mx-auto w-14 h-14 rounded-full bg-[#1D9FD8]/15 border border-[#1D9FD8]/30 flex items-center justify-center text-[#38BDF8]">
            <User className="w-6 h-6" />
          </div>

          <div className="space-y-1.5">
            <h1 className="font-heading text-3xl font-extrabold text-white tracking-tight">
              Enter chest NO.
            </h1>
            <p className="text-xs sm:text-sm text-slate-400">
              Search student achievements and registered programs
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              handleLookup(queryInput)
            }}
            className="space-y-3.5"
          >
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={queryInput}
                onChange={(e) => {
                  setQueryInput(e.target.value.toUpperCase())
                  if (searchError) setSearchError(null)
                }}
                placeholder="ENTER CHEST NUMBER..."
                aria-label="Enter Chest Number"
                className="w-full rounded-xl border border-white/15 bg-[#121D3A] pl-11 pr-4 py-3.5 text-sm font-semibold tracking-wider text-white placeholder:text-slate-400 focus:outline-none focus:border-[#38BDF8] focus:ring-2 focus:ring-[#38BDF8]/25 transition"
              />
            </div>

            {searchError && (
              <p className="text-xs font-medium text-[#FF6B4A] bg-[#E45231]/10 border border-[#E45231]/30 rounded-xl px-3 py-2">
                {searchError}
              </p>
            )}

            <button
              type="submit"
              className="w-full rounded-xl bg-gradient-to-r from-[#0284C7] to-[#2563EB] hover:brightness-110 text-white font-bold text-sm py-3.5 flex items-center justify-center gap-2 shadow-lg shadow-blue-950/40 transition cursor-pointer"
            >
              <span>Search</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="flex items-center gap-3 text-[11px] font-bold uppercase tracking-widest text-slate-500">
            <span className="h-px flex-1 bg-white/10" />
            <span>OR</span>
            <span className="h-px flex-1 bg-white/10" />
          </div>

          <button
            type="button"
            onClick={() => setScannerOpen(true)}
            className="w-full rounded-xl border border-[#E45231]/45 bg-[#E45231]/5 hover:bg-[#E45231]/15 text-[#FF6B4A] font-bold text-sm py-3.5 flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <Camera className="w-4 h-4" />
            <span>Scan QR Code</span>
          </button>
        </div>

        {/* Live QR Scanner Modal */}
        {scannerOpen && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-md rounded-3xl border border-white/15 bg-[#17161B] p-6 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <QrCode className="w-5 h-5 text-[#38BDF8]" />
                  <h2 className="font-heading text-lg font-bold text-white">Scan Candidate QR</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setScannerOpen(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
                  aria-label="Close scanner"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="relative aspect-square rounded-2xl overflow-hidden bg-black border border-white/10 flex items-center justify-center">
                <video ref={videoRef} className="w-full h-full object-cover" muted playsInline />
                <canvas ref={canvasRef} className="hidden" />
                <div className="pointer-events-none absolute inset-10 border-2 border-[#38BDF8]/80 rounded-2xl shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
              </div>

              {scannerError && (
                <p className="text-xs text-[#FF6B4A] bg-[#E45231]/10 border border-[#E45231]/30 rounded-xl p-3">
                  {scannerError}
                </p>
              )}

              <label className="w-full rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-200 py-3 px-4 flex items-center justify-center gap-2 cursor-pointer transition">
                <Upload className="w-4 h-4 text-[#38BDF8]" />
                <span>Upload QR Code Image Instead</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleQrImageUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        )}
      </section>
    )
  }

  // =========================================================================
  // VIEW 2: CANDIDATE DASHBOARD (Matches Screenshot 2 + Poster & Certificate)
  // =========================================================================
  return (
    <section className="min-h-[calc(100vh-4rem)] bg-[#131216] px-4 sm:px-6 py-6 sm:py-8">
      <div className="mx-auto max-w-[1240px] space-y-6">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <button
              type="button"
              onClick={handleBackToSearch}
              className="w-10 h-10 rounded-xl border border-white/10 bg-[#17161B] hover:bg-white/10 text-slate-200 flex items-center justify-center transition cursor-pointer"
              aria-label="Back to search"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="font-heading text-2xl sm:text-3xl font-extrabold text-white">
                  Candidate Dashboard
                </h1>
                <span className="rounded-lg border border-[#1D9FD8]/30 bg-[#1D9FD8]/15 px-2.5 py-0.5 font-mono text-xs font-bold text-[#38BDF8]">
                  {candidate.chestNumber}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                <span className="font-bold text-[#38BDF8]">THANAFUS 7.0</span>
                <span className="mx-1.5 text-slate-600">|</span>
                Participant Performance Hub
              </p>
            </div>
          </div>
        </div>

        {/* Profile Hero Card */}
        <div className="rounded-3xl border border-white/10 bg-[#17161B]/95 p-6 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-xl">
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-16 h-16 rounded-2xl border border-[#E45231]/40 bg-[#E45231]/10 flex items-center justify-center text-[#E45231] shrink-0 overflow-hidden">
              {candidate.photoUrl ? (
                <img
                  src={candidate.photoUrl}
                  alt={candidate.fullName}
                  className="h-full w-full object-cover"
                />
              ) : (
                <Users className="w-7 h-7" />
              )}
            </div>
            <div className="space-y-2">
              <h2 className="font-heading text-2xl sm:text-3xl font-extrabold text-white">
                {candidate.fullName}
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#1D9FD8]/15 border border-[#1D9FD8]/30 px-3 py-0.5 text-xs font-bold text-[#38BDF8] capitalize">
                  {candidate.ageCategory}
                </span>
                <span className="rounded-full bg-[#E45231] px-3 py-0.5 text-xs font-bold text-white uppercase tracking-wide">
                  {college?.name || 'CDIC Affiliated College'}
                </span>
                <span className="rounded-full bg-white/10 border border-white/10 px-3 py-0.5 font-mono text-xs font-semibold text-slate-200">
                  ID: {candidate.chestNumber}
                </span>
              </div>
            </div>
          </div>

          {/* QR Code & Quick Actions */}
          <div className="rounded-2xl border border-white/10 bg-[#081026] p-4 flex flex-col items-center gap-2.5 self-start md:self-auto">
            <div className="w-24 h-24 rounded-xl bg-white p-1.5 flex items-center justify-center">
              {qrDataUrl ? (
                <img src={qrDataUrl} alt={`QR for ${candidate.chestNumber}`} className="w-full h-full" />
              ) : (
                <QrCode className="w-16 h-16 text-[#111015]" />
              )}
            </div>
            <div className="flex items-center gap-3 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => {
                  if (qrDataUrl) {
                    triggerPngDownload(qrDataUrl, `THANAFUS-QR-${candidate.chestNumber}.png`)
                    showToast(`Downloaded QR for ${candidate.chestNumber}`)
                  }
                }}
                className="text-[#38BDF8] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3 h-3" />
                Download QR
              </button>
              <span className="text-slate-600">•</span>
              <button
                type="button"
                onClick={handleOpenIdCard}
                disabled={generatingAsset}
                className="text-[#38BDF8] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <CreditCard className="w-3 h-3" />
                ID Card
              </button>
              <span className="text-slate-600">•</span>
              <button
                type="button"
                onClick={() => window.print()}
                className="text-slate-300 hover:text-white flex items-center gap-1 cursor-pointer"
              >
                <Printer className="w-3 h-3" />
                Print
              </button>
            </div>
          </div>
        </div>

        {/* Navigation Pill Tabs */}
        <div className="inline-flex flex-wrap items-center gap-1 rounded-2xl border border-white/10 bg-[#17161B]/95 p-1.5">
          {[
            { id: 'overview' as const, label: 'Overview', icon: TrendingUp },
            { id: 'registrations' as const, label: `Registrations (${stats.totalRegs})`, icon: Calendar },
            { id: 'scores' as const, label: `Scores & Ranks (${stats.totalScores})`, icon: Trophy },
          ].map((tab) => {
            const Icon = tab.icon
            const active = activeTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  'px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer',
                  active
                    ? 'bg-[#1D9FD8]/20 text-[#38BDF8] border border-[#1D9FD8]/35'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                )}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            )
          })}
        </div>

        {/* TAB 1: OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="rounded-3xl border border-white/10 bg-[#17161B]/95 p-6 space-y-7">
            <div className="space-y-4">
              <h3 className="font-heading text-base font-bold text-white">Statistics Overview</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <StatTile
                  label="Total Registrations"
                  value={stats.totalRegs}
                  accent="blue"
                  icon={<Calendar className="w-4 h-4" />}
                />
                <StatTile
                  label="Approved Registrations"
                  value={stats.approvedRegs}
                  accent="teal"
                  icon={<CheckCircle2 className="w-4 h-4" />}
                />
                <StatTile
                  label="Pending Registrations"
                  value={stats.pendingRegs}
                  accent="gold"
                  icon={<Clock className="w-4 h-4" />}
                />
                <StatTile
                  label="Total Scores"
                  value={stats.totalScores}
                  accent="purple"
                  icon={<Trophy className="w-4 h-4" />}
                />
                <StatTile
                  label="Total Points"
                  value={stats.totalPoints}
                  accent="coral"
                  icon={<TrendingUp className="w-4 h-4" />}
                />
                <StatTile
                  label="Average Score"
                  value={stats.avgScore}
                  accent="pink"
                  icon={<Award className="w-4 h-4" />}
                />
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="font-heading text-base font-bold text-white">Medals &amp; Achievements</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <MedalTile label="First Place" count={stats.firstPlace} tone="gold" />
                <MedalTile label="Second Place" count={stats.secondPlace} tone="silver" />
                <MedalTile label="Third Place" count={stats.thirdPlace} tone="bronze" />
              </div>
            </div>

            {/* Prize Poster & Certificate Quick Downloads */}
            {prizeScores.length > 0 && (
              <div className="rounded-2xl border border-[#F4A629]/30 bg-gradient-to-r from-[#F4A629]/10 via-[#17161B] to-[#1D9FD8]/10 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-[#F4A629]" />
                    <h3 className="font-heading text-base font-bold text-white">
                      Winner Posters &amp; Certificates Ready
                    </h3>
                  </div>
                  <span className="text-xs text-slate-300">
                    {prizeScores.length} {prizeScores.length === 1 ? 'achievement' : 'achievements'} eligible
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {prizeScores.map((sc) => {
                    const ev = events.find((e) => e.id === sc.eventId)
                    return (
                      <div
                        key={sc.id}
                        className="rounded-xl border border-white/10 bg-[#081026]/90 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div>
                          <p className="text-xs font-mono text-[#38BDF8]">{ev?.code}</p>
                          <p className="font-bold text-sm text-white">{ev?.title || 'Program'}</p>
                          <p className="text-xs text-[#F4A629] mt-0.5">
                            {sc.position ? `${sc.position}${sc.position === 1 ? 'st' : sc.position === 2 ? 'nd' : 'rd'} Place` : 'Merit'}
                            {sc.grade ? ` • Grade ${sc.grade}` : ''} • +{sc.pointsAwarded} pts
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleOpenAchievementAsset(sc.id, 'poster')}
                            disabled={generatingAsset}
                            className="rounded-lg bg-[#E45231] hover:bg-[#d14727] text-white px-3 py-2 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                          >
                            <ImageIcon className="w-3.5 h-3.5" />
                            Poster
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenAchievementAsset(sc.id, 'certificate')}
                            disabled={generatingAsset}
                            className="rounded-lg bg-[#1D9FD8] hover:bg-[#1688ba] text-white px-3 py-2 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                          >
                            <FileCheck2 className="w-3.5 h-3.5" />
                            Certificate
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: REGISTRATIONS */}
        {activeTab === 'registrations' && (
          <div className="rounded-3xl border border-white/10 bg-[#17161B]/95 p-6 space-y-4">
            <h3 className="font-heading text-lg font-bold text-white">Registered Programs</h3>
            {candidateRegistrations.length === 0 ? (
              <p className="text-sm text-slate-400 py-8 text-center">
                No program registrations found for {candidate.chestNumber} yet.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {candidateRegistrations.map((reg) => {
                  const ev = events.find((e) => e.id === reg.eventId)
                  const venue = venues.find((v) => v.id === ev?.venueId)
                  return (
                    <div
                      key={reg.id}
                      className="rounded-2xl border border-white/10 bg-[#081026] p-4 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="font-mono text-xs font-bold text-[#38BDF8]">
                            {ev?.code || 'EVENT'}
                          </span>
                          <h4 className="font-heading font-bold text-base text-white mt-0.5">
                            {ev?.title || 'Registered Program'}
                          </h4>
                        </div>
                        <span
                          className={cn(
                            'rounded-md border px-2.5 py-0.5 text-[10px] font-mono font-bold tracking-wider uppercase',
                            reg.status === 'approved'
                              ? 'bg-teal-500/20 text-teal-300 border-teal-500/35'
                              : reg.status === 'rejected'
                                ? 'bg-[#E45231]/20 text-[#FF6B4A] border-[#E45231]/35'
                                : 'bg-[#F4A629]/20 text-[#F4A629] border-[#F4A629]/35'
                          )}
                        >
                          {reg.status}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                        <span>Code Letter: <strong className="text-white">{reg.codeLetter || '—'}</strong></span>
                        <span>Type: <strong className="text-white capitalize">{ev?.participationType || 'individual'}</strong></span>
                        {venue && <span>Venue: <strong className="text-white">{venue.name}</strong></span>}
                        {ev?.timeSlot && <span>Day {ev.day} • {ev.timeSlot}</span>}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: SCORES & RANKS (With Poster & Certificate Downloads) */}
        {activeTab === 'scores' && (
          <div className="rounded-3xl border border-white/10 bg-[#17161B]/95 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-heading text-lg font-bold text-white">Scores, Ranks &amp; Downloads</h3>
              <span className="text-xs text-slate-400 flex items-center gap-1.5">
                <BarChart3 className="w-3.5 h-3.5 text-[#38BDF8]" />
                Published official results only
              </span>
            </div>

            {candidateScores.length === 0 ? (
              <p className="text-sm text-slate-400 py-8 text-center">
                No published results yet for {candidate.chestNumber}. Posters and certificates will appear here once results are published.
              </p>
            ) : (
              <div className="space-y-3">
                {candidateScores.map((sc) => {
                  const ev = events.find((e) => e.id === sc.eventId)
                  const hasPrize = Boolean(sc.position || sc.grade)
                  return (
                    <div
                      key={sc.id}
                      className="rounded-2xl border border-white/10 bg-[#081026] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#38BDF8]">
                            {ev?.code}
                          </span>
                          {sc.position && (
                            <span className="rounded-full bg-[#F4A629]/20 border border-[#F4A629]/40 px-2.5 py-0.5 text-xs font-bold text-[#F4A629]">
                              {sc.position === 1 ? '1st Place' : sc.position === 2 ? '2nd Place' : '3rd Place'}
                            </span>
                          )}
                          {sc.grade && (
                            <span className="rounded-full bg-[#1D9FD8]/20 border border-[#1D9FD8]/35 px-2.5 py-0.5 text-xs font-bold text-[#38BDF8]">
                              Grade {sc.grade}
                            </span>
                          )}
                        </div>
                        <h4 className="font-heading text-lg font-bold text-white">
                          {ev?.title || 'Competition Event'}
                        </h4>
                        <p className="text-xs text-slate-400">
                          Total Score: <strong className="text-white">{sc.totalScore}</strong>
                          <span className="mx-2">•</span>
                          Points Awarded: <strong className="text-[#F4A629]">+{sc.pointsAwarded}</strong>
                          {sc.remarks ? (
                            <>
                              <span className="mx-2">•</span>
                              <span>{sc.remarks}</span>
                            </>
                          ) : null}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        {hasPrize && (
                          <button
                            type="button"
                            onClick={() => handleOpenAchievementAsset(sc.id, 'poster')}
                            disabled={generatingAsset}
                            className="rounded-xl bg-[#E45231] hover:bg-[#d14727] text-white px-4 py-2.5 text-xs font-bold flex items-center gap-2 shadow transition cursor-pointer"
                          >
                            <ImageIcon className="w-4 h-4" />
                            <span>Download Poster</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleOpenAchievementAsset(sc.id, 'certificate')}
                          disabled={generatingAsset}
                          className="rounded-xl bg-[#1D9FD8] hover:bg-[#1688ba] text-white px-4 py-2.5 text-xs font-bold flex items-center gap-2 shadow transition cursor-pointer"
                        >
                          <FileCheck2 className="w-4 h-4" />
                          <span>Download Certificate</span>
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Preview & Download Modal (ID Card, Winner Poster, Certificate) */}
      {previewModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-3xl border border-white/15 bg-[#17161B] p-5 sm:p-6 space-y-4 shadow-2xl max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-heading text-base sm:text-lg font-bold text-white truncate">
                {previewModal.title}
              </h3>
              <button
                type="button"
                onClick={() => setPreviewModal(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
                aria-label="Close preview"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-auto rounded-2xl bg-[#131216] border border-white/10 p-3 flex items-center justify-center">
              <img
                src={previewModal.dataUrl}
                alt={previewModal.title}
                className="max-h-[64vh] w-auto rounded-xl object-contain shadow-lg"
              />
            </div>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setPreviewModal(null)}
                className="rounded-xl border border-white/15 px-4 py-2.5 text-xs font-semibold text-slate-300 hover:bg-white/10 cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerPngDownload(previewModal.dataUrl, previewModal.filename)
                  showToast(`Downloaded ${previewModal.filename}`)
                }}
                className="rounded-xl bg-[#1D9FD8] hover:bg-[#1688ba] text-white px-5 py-2.5 text-xs font-bold flex items-center gap-2 shadow cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Download PNG</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

const ACCENT_CLASSES: Record<
  'blue' | 'teal' | 'gold' | 'purple' | 'coral' | 'pink',
  { card: string; num: string; iconBox: string }
> = {
  blue: {
    card: 'border-[#1D9FD8]/20 bg-[#191820]',
    num: 'text-[#38BDF8]',
    iconBox: 'bg-[#1D9FD8] text-white',
  },
  teal: {
    card: 'border-teal-500/25 bg-[#0A2229]',
    num: 'text-teal-300',
    iconBox: 'bg-teal-500 text-white',
  },
  gold: {
    card: 'border-[#F4A629]/25 bg-[#1F1A14]',
    num: 'text-[#F4A629]',
    iconBox: 'bg-[#F4A629] text-[#111015]',
  },
  purple: {
    card: 'border-violet-500/25 bg-[#1A1333]',
    num: 'text-violet-300',
    iconBox: 'bg-violet-500 text-white',
  },
  coral: {
    card: 'border-[#E45231]/25 bg-[#24131A]',
    num: 'text-[#FF6B4A]',
    iconBox: 'bg-[#E45231] text-white',
  },
  pink: {
    card: 'border-pink-500/25 bg-[#231227]',
    num: 'text-pink-300',
    iconBox: 'bg-pink-500 text-white',
  },
}

const StatTile: React.FC<{
  label: string
  value: number | string
  accent: keyof typeof ACCENT_CLASSES
  icon: React.ReactNode
}> = ({ label, value, accent, icon }) => {
  const styles = ACCENT_CLASSES[accent]
  return (
    <div className={cn('rounded-2xl border p-4 flex items-center justify-between gap-4', styles.card)}>
      <div className="space-y-1">
        <p className="text-xs font-medium text-slate-300">{label}</p>
        <p className={cn('font-heading text-2xl sm:text-3xl font-extrabold tabular-nums', styles.num)}>
          {value}
        </p>
      </div>
      <div className={cn('w-10 h-10 rounded-xl flex items-center justify-center shrink-0', styles.iconBox)}>
        {icon}
      </div>
    </div>
  )
}

const MedalTile: React.FC<{
  label: string
  count: number
  tone: 'gold' | 'silver' | 'bronze'
}> = ({ label, count, tone }) => {
  const color =
    tone === 'gold'
      ? 'text-[#F4A629]'
      : tone === 'silver'
        ? 'text-slate-300'
        : 'text-[#E45231]'
  return (
    <div className="rounded-2xl border border-white/10 bg-[#081026] p-4 flex items-center justify-between gap-4">
      <div className="space-y-1">
        <p className="text-xs font-medium text-slate-400">{label}</p>
        <p className={cn('font-heading text-2xl font-extrabold tabular-nums', color)}>{count}</p>
      </div>
      <Medal className={cn('w-6 h-6 shrink-0', color)} />
    </div>
  )
}
