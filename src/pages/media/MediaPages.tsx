import React, { useMemo, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { motion } from 'motion/react'
import {
  ArrowUpRight,
  Camera,
  Download,
  FileText,
  Frame,
  Image as ImageIcon,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { useFestStore } from '@/store/useFestStore'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { GalleryPublisher } from '@/components/media/GalleryPublisher'
import { MediaFrameStudio } from '@/components/media/MediaFrameStudio'
import { WinnerPostersPanel } from '@/components/media/WinnerPostersPanel'
import { cn } from '@/utils/cn'

type MediaTab = 'overview' | 'winners' | 'studio' | 'uploads'

export const MediaDashboardPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const [tab, setTab] = useState<MediaTab>('overview')

  const albums = useFestStore((s) => s.albums)
  const news = useFestStore((s) => s.news)
  const mediaFrames = useFestStore((s) => s.mediaFrames)
  const mediaPosts = useFestStore((s) => s.mediaPosts)
  const toggleMediaPostStatus = useFestStore((s) => s.toggleMediaPostStatus)
  const deleteMediaPost = useFestStore((s) => s.deleteMediaPost)

  const postersCount = useMemo(
    () => mediaPosts.filter((p) => p.kind === 'poster').length,
    [mediaPosts]
  )
  const photosCount = useMemo(
    () => mediaPosts.filter((p) => p.kind === 'photo').length,
    [mediaPosts]
  )
  const publishedPostsCount = useMemo(
    () => mediaPosts.filter((p) => p.status === 'published').length,
    [mediaPosts]
  )

  const totalAssets = mediaPosts.length + mediaFrames.length + news.length + albums.length
  const chartBars = useMemo(() => {
    const items = [
      { label: 'Posters', val: postersCount, color: 'from-[#C4B5FD] to-[#A78BFA]' },
      { label: 'Photos', val: photosCount, color: 'from-[#38BDF8] to-[#0EA5E9]' },
      { label: 'Frames', val: mediaFrames.length, color: 'from-[#FCD34D] to-[#F59E0B]' },
      { label: 'News', val: news.length, color: 'from-[#6EE7B7] to-[#10B981]' },
      { label: 'Albums', val: albums.length, color: 'from-[#F9A8D4] to-[#EC4899]' },
    ]
    const max = Math.max(4, ...items.map((i) => i.val))
    return items.map((i) => ({ ...i, pct: Math.round((i.val / max) * 100) }))
  }, [albums.length, mediaFrames.length, news.length, photosCount, postersCount])

  const card = cn('rounded-3xl p-5', light ? 'tf-card-light' : 'tf-card-dark')
  const mutedText = light ? 'text-zinc-500' : 'text-zinc-400'

  return (
    <div className="space-y-6">
      {/* Header + Pill Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-semibold tracking-tight">Media Overview</h1>
          <p className={cn('text-xs mt-0.5', mutedText)}>
            THANAFUS 7.0 • Posters, Framed Photos, Color Grading &amp; News Studio
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            className={cn(
              'inline-flex items-center rounded-full p-1 border',
              light ? 'bg-zinc-100 border-zinc-200' : 'bg-[#17161B] border-white/[0.08]'
            )}
          >
            {[
              { id: 'overview', label: 'Overview' },
              { id: 'winners', label: 'Winner Posters' },
              { id: 'studio', label: 'Frame Studio' },
              { id: 'uploads', label: `Uploads (${mediaPosts.length})` },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as MediaTab)}
                className={cn(
                  'rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer',
                  tab === t.id
                    ? light
                      ? 'bg-white text-zinc-900 shadow-sm'
                      : 'bg-white text-[#111015]'
                    : mutedText
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          <Link to="/media/gallery" className="inline-flex items-center gap-2 text-sm font-semibold">
            <Camera size={16} /> Upload gallery photos
          </Link>
          <button
            type="button"
            onClick={() => setTab('studio')}
            className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#C4B5FD] to-[#38BDF8] text-[#111015] px-4 py-2 text-xs font-semibold cursor-pointer shadow-sm hover:opacity-95 transition"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Open Full Studio
          </button>
        </div>
      </div>

      {tab === 'winners' && <WinnerPostersPanel light={light} />}

      {tab === 'studio' && <MediaFrameStudio light={light} />}

      {tab === 'uploads' && (
        <div className={card}>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="font-heading text-lg font-semibold">All Posters &amp; Framed Photos</h2>
              <p className={cn('text-xs', mutedText)}>
                {publishedPostsCount} published • {mediaPosts.length - publishedPostsCount} drafts
              </p>
            </div>
            <button
              type="button"
              onClick={() => setTab('studio')}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#38BDF8] text-[#111015] px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Create Poster / Photo
            </button>
          </div>

          {mediaPosts.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <ImageIcon className="w-8 h-8 mx-auto text-[#C4B5FD] opacity-70" />
              <p className={cn('text-xs', mutedText)}>
                No posters or framed photos uploaded yet. Open Frame Studio to create one.
              </p>
            </div>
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
                  <div className="aspect-square bg-black/40 overflow-hidden">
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
                      <h3 className="font-semibold text-xs mt-1 truncate">{post.title}</h3>
                      <p className={cn('text-[10px] truncate', mutedText)}>
                        {post.frameName} • {post.width}×{post.height}
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
                      <button
                        type="button"
                        onClick={() => toggleMediaPostStatus(post.id)}
                        className="rounded-lg border border-white/10 px-2.5 py-1 text-[10px] font-medium hover:bg-white/[0.06] cursor-pointer"
                      >
                        {post.status === 'published' ? 'Set Draft' : 'Publish'}
                      </button>
                      <div className="flex items-center gap-1">
                        <a
                          href={post.imageDataUrl}
                          download={`${post.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.jpg`}
                          className="p-1.5 rounded-lg border border-white/10 hover:bg-white/[0.06]"
                        >
                          <Download className="w-3 h-3 text-[#6EE7B7]" />
                        </a>
                        <button
                          type="button"
                          onClick={() => deleteMediaPost(post.id)}
                          className="p-1.5 rounded-lg border border-white/10 hover:bg-rose-500/20 text-rose-300 cursor-pointer"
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
      )}

      {tab === 'overview' && (
        <>
          {/* 4 Pastel KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                label: 'Posters Created',
                val: postersCount,
                pill: `${publishedPostsCount} live`,
                pillCls: 'bg-[#C4B5FD]/15 text-[#C4B5FD]',
                onClick: () => setTab('uploads'),
              },
              {
                label: 'Event Photos',
                val: photosCount,
                pill: 'Graded',
                pillCls: 'bg-[#38BDF8]/15 text-[#38BDF8]',
                onClick: () => setTab('studio'),
              },
              {
                label: 'Model Frames',
                val: mediaFrames.length,
                pill: 'Templates',
                pillCls: 'bg-[#FCD34D]/15 text-[#FCD34D]',
                onClick: () => setTab('studio'),
              },
              {
                label: 'News & Dispatches',
                val: news.length,
                pill: 'Public',
                pillCls: 'bg-[#6EE7B7]/15 text-[#6EE7B7]',
                to: '/media/news',
              },
            ].map((kpi, idx) => (
              <motion.div
                key={kpi.label}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.04 }}
                whileHover={{ y: -2 }}
                className={card}
              >
                <div className="flex items-center justify-between">
                  <span className={cn('text-xs font-medium', mutedText)}>{kpi.label}</span>
                  {kpi.to ? (
                    <Link
                      to={kpi.to}
                      className={cn(
                        'w-7 h-7 rounded-lg border flex items-center justify-center transition',
                        light ? 'border-zinc-200 text-zinc-500 hover:bg-zinc-50' : 'border-white/[0.08] text-zinc-400 hover:bg-white/[0.06]'
                      )}
                    >
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={kpi.onClick}
                      className={cn(
                        'w-7 h-7 rounded-lg border flex items-center justify-center transition cursor-pointer',
                        light ? 'border-zinc-200 text-zinc-500 hover:bg-zinc-50' : 'border-white/[0.08] text-zinc-400 hover:bg-white/[0.06]'
                      )}
                    >
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <div className="flex items-baseline gap-2.5 mt-3">
                  <span className="font-display text-3xl font-semibold tabular-nums">{kpi.val}</span>
                  <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-semibold', kpi.pillCls)}>
                    {kpi.pill}
                  </span>
                </div>
              </motion.div>
            ))}
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Bar Chart */}
            <div className={cn(card, 'lg:col-span-8 flex flex-col justify-between')}>
              <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                <div>
                  <h2 className="font-heading text-base font-semibold">Creative Output &amp; Reach</h2>
                  <p className={cn('text-xs mt-0.5', mutedText)}>
                    Posters, graded event photos, saved model frames, and dispatches
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTab('studio')}
                  className="rounded-full bg-[#38BDF8] text-[#111015] px-4 py-1.5 text-xs font-semibold cursor-pointer hover:opacity-95 transition"
                >
                  + Create Poster / Photo
                </button>
              </div>

              <div className="grid grid-cols-5 gap-4 items-end h-44 pt-4">
                {chartBars.map((b) => (
                  <div key={b.label} className="flex flex-col items-center gap-2 h-full justify-end">
                    <span className="text-[11px] font-mono tabular-nums">{b.val}</span>
                    <div className="w-full max-w-[56px] h-28 rounded-2xl bg-white/[0.04] flex items-end overflow-hidden p-1">
                      <div
                        className={cn('w-full rounded-xl bg-gradient-to-t transition-all duration-500', b.color)}
                        style={{ height: `${Math.max(10, b.pct)}%` }}
                      />
                    </div>
                    <span className={cn('text-[11px]', mutedText)}>{b.label}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Content Mix Donut */}
            <div className={cn(card, 'lg:col-span-4 flex flex-col justify-between')}>
              <div>
                <h2 className="font-heading text-base font-semibold">Content Mix</h2>
                <p className={cn('text-xs mt-0.5', mutedText)}>Distribution across studio assets</p>
              </div>

              <div className="my-5 flex items-center justify-center">
                <div className="relative w-36 h-36 rounded-full border-[14px] border-[#C4B5FD]/80 flex flex-col items-center justify-center">
                  <span className="font-display text-2xl font-semibold tabular-nums">{totalAssets}</span>
                  <span className={cn('text-[10px] tracking-widest uppercase', mutedText)}>ASSETS</span>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs pt-2 border-t border-white/[0.06]">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#C4B5FD]" />
                  Frames Ready
                </span>
                <span className="font-mono font-semibold">{mediaFrames.length}</span>
              </div>
            </div>
          </div>

          {/* Recent Posters & Photos */}
          <div className={card}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-heading text-base font-semibold">Recent Posters &amp; Photos</h2>
              <Link
                to="/media/gallery?studio"
                className="text-xs font-semibold text-[#C4B5FD] hover:underline flex items-center gap-1"
              >
                <Frame className="w-3.5 h-3.5" />
                Open Frame Studio →
              </Link>
            </div>

            {mediaPosts.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/10 p-6 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold">Start by adding your 3–4 Model Frames</p>
                  <p className={cn('text-[11px] mt-0.5', mutedText)}>
                    Set FRAME NAME &amp; size, upload your photo, zoom/crop/color grade, and export or publish!
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTab('studio')}
                  className="rounded-full bg-[#C4B5FD] text-[#111015] px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  Open Frame Studio
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {mediaPosts.slice(0, 4).map((post) => (
                  <div
                    key={post.id}
                    className={cn(
                      'rounded-2xl border overflow-hidden',
                      light ? 'border-zinc-200' : 'border-white/[0.08]'
                    )}
                  >
                    <div className="aspect-square bg-black/40">
                      <img src={post.imageDataUrl} alt={post.title} className="w-full h-full object-cover" />
                    </div>
                    <div className="p-3 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate">{post.title}</p>
                        <p className={cn('text-[10px] truncate', mutedText)}>{post.frameName}</p>
                      </div>
                      <StatusBadge label={post.status} variant={post.status === 'published' ? 'green' : 'gold'} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}

export const MediaGalleryPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const [studio, setStudio] = useState(() => new URLSearchParams(location.search).has('studio'))
  return <div className="space-y-5">
    <div className="flex items-center flex-wrap gap-2">
      {['Gallery uploads', 'Frame Studio'].map((label,i) =>
        <button key={label} type="button" aria-pressed={studio === !!i} onClick={() => setStudio(!!i)}
          className={cn('rounded-full px-4 py-2 font-semibold text-sm cursor-pointer',
            studio === !!i ? 'bg-sky-400 text-slate-950' : 'border border-current/20')}>{label}</button>)}
    </div>
    <div hidden={studio}><GalleryPublisher /></div>
    {studio && <MediaFrameStudio light={light} />}
  </div>
}

export const MediaWinnerPostersPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  return <WinnerPostersPanel light={light} />
}

export const MediaNewsPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const news = useFestStore((s) => s.news)
  const addNewsUpdate = useFestStore((s) => s.addNewsUpdate)
  const [title, setTitle] = useState('')
  const [summary, setSummary] = useState('')
  const [category, setCategory] = useState<'Highlight' | 'Notice' | 'Press Release'>('Highlight')

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !summary.trim()) return
    addNewsUpdate({
      title,
      category,
      author: 'Media Team',
      summary,
      content: summary,
      status: 'published',
    })
    setTitle('')
    setSummary('')
  }

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-2xl font-bold">News &amp; Press Releases</h1>
      <form
        onSubmit={handlePublish}
        className={cn(
          'rounded-2xl border p-5 space-y-3',
          light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#17161B] border-[#38BDF8]/18'
        )}
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Headline..."
            className="sm:col-span-2 rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as 'Highlight' | 'Notice' | 'Press Release')}
            className="rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm"
          >
            <option value="Highlight" className="text-black">Highlight</option>
            <option value="Notice" className="text-black">Notice</option>
            <option value="Press Release" className="text-black">Press Release</option>
          </select>
        </div>
        <textarea
          required
          rows={3}
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          placeholder="Editorial summary..."
          className="w-full rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm"
        />
        <button
          type="submit"
          className="rounded-xl bg-[#38BDF8] text-[#111015] px-5 py-2 text-xs font-semibold cursor-pointer"
        >
          Publish to Public Updates
        </button>
      </form>

      <div className="space-y-3">
        {news.map((n) => (
          <div
            key={n.id}
            className={cn(
              'rounded-2xl border p-4 flex items-center justify-between',
              light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#17161B] border-[#38BDF8]/18'
            )}
          >
            <div>
              <p className="font-semibold text-sm flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#38BDF8]" /> {n.title}
              </p>
              <p className="text-xs opacity-70 mt-1">
                {n.category} • {n.date}
              </p>
            </div>
            <StatusBadge label={n.status} variant="green" />
          </div>
        ))}
      </div>
    </div>
  )
}

export const MediaCoveragePage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const albums = useFestStore((s) => s.albums)
  return (
    <div className="space-y-5">
      <h1 className="font-heading text-2xl font-bold">Posters, Brand Kit &amp; Coverage Assignments</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[
          { title: 'Amphitheatre Noor — Sufi Qawwali Reel', crew: 'Nihaara S. & Zaid K.', slot: 'Day 2 • 14:00' },
          { title: 'Winner Poster Template — Contemporary Luxury', crew: 'Design Desk', slot: 'Phase 01 Theme' },
        ].map((item) => (
          <div
            key={item.title}
            className={cn(
              'rounded-2xl border p-5 space-y-2',
              light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#17161B] border-[#38BDF8]/18'
            )}
          >
            <Sparkles className="w-5 h-5 text-[#38BDF8]" />
            <h3 className="font-heading font-bold">{item.title}</h3>
            <p className="text-xs opacity-70">
              {item.crew} • {item.slot}
            </p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {albums.map((alb) => (
          <div
            key={alb.id}
            className={cn(
              'rounded-2xl border p-5 space-y-2',
              light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#17161B] border-[#38BDF8]/18'
            )}
          >
            <Camera className="w-5 h-5 text-[#38BDF8]" />
            <h3 className="font-heading font-bold">{alb.title}</h3>
            <p className="text-xs opacity-70">
              {alb.date} • {alb.photos.length} frames
            </p>
            <StatusBadge label={alb.status} variant="green" />
          </div>
        ))}
      </div>
    </div>
  )
}
