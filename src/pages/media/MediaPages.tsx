import React, { useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowUpRight, Camera, FileText, Sparkles, Upload } from 'lucide-react'
import { useFestStore } from '@/store/useFestStore'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { cn } from '@/utils/cn'

export const MediaDashboardPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const albums = useFestStore((s) => s.albums)
  const news = useFestStore((s) => s.news)
  const card = cn('rounded-2xl border p-5 transition-all', light ? 'bg-white border-slate-200 shadow-sm' : 'bg-[#0C101D] border-white/[0.08] shadow-xl')

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-[#38BDF8]">THANAFUS 7.0 Media Studio</p>
        <h1 className="font-heading text-2xl sm:text-3xl font-extrabold mt-1">Creative &amp; Editorial Operations</h1>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: 'Published Albums', val: albums.length, to: '/media/gallery', color: '#38BDF8' },
          { label: 'News & Dispatches', val: news.length, to: '/media/news', color: '#F5A623' },
          { label: '1G Brand Assets', val: 2, to: '/media/coverage', color: '#E85432' },
        ].map((kpi, idx) => (
          <motion.div key={kpi.label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.05 }} whileHover={{ y: -3 }} className={card}>
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400">{kpi.label}</span>
              <Link to={kpi.to} className="w-7 h-7 rounded-full border border-white/15 flex items-center justify-center hover:bg-white/10">
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <p className="font-display text-3xl font-black mt-3" style={{ color: kpi.color }}>{kpi.val}</p>
          </motion.div>
        ))}
      </div>
    </div>
  )
}

export const MediaGalleryPage: React.FC = () => {
  const { light } = useOutletContext<{ light: boolean }>()
  const albums = useFestStore((s) => s.albums)
  const showToast = useFestStore((s) => s.showToast)

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="font-heading text-2xl font-bold">Gallery &amp; Album Manager</h1>
        <label className="inline-flex items-center gap-2 rounded-xl bg-[#38BDF8] text-[#090D1F] px-4 py-2 text-xs font-semibold cursor-pointer">
          <Upload className="w-4 h-4" />
          <span>Local Upload Preview</span>
          <input type="file" className="hidden" onChange={(e) => showToast(`Previewed local media file: ${e.target.files?.[0]?.name ?? 'photo.jpg'}`)} />
        </label>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {albums.map((alb) => (
          <div key={alb.id} className={cn('rounded-2xl border p-5 space-y-2', light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#0B1430] border-[#38BDF8]/18')}>
            <Camera className="w-5 h-5 text-[#38BDF8]" />
            <h3 className="font-heading font-bold">{alb.title}</h3>
            <p className="text-xs opacity-70">{alb.date} • {alb.photos.length} frames</p>
            <StatusBadge label={alb.status} variant="green" />
          </div>
        ))}
      </div>
    </div>
  )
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
      author: 'Media Team (Demo)',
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
      <form onSubmit={handlePublish} className={cn('rounded-2xl border p-5 space-y-3', light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#0B1430] border-[#38BDF8]/18')}>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input type="text" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Headline..." className="sm:col-span-2 rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm" />
          <select value={category} onChange={(e) => setCategory(e.target.value as 'Highlight' | 'Notice' | 'Press Release')} className="rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm">
            <option value="Highlight" className="text-black">Highlight</option>
            <option value="Notice" className="text-black">Notice</option>
            <option value="Press Release" className="text-black">Press Release</option>
          </select>
        </div>
        <textarea required rows={3} value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="Editorial summary..." className="w-full rounded-xl border border-current/20 bg-transparent px-3 py-2 text-sm" />
        <button type="submit" className="rounded-xl bg-[#38BDF8] text-[#090D1F] px-5 py-2 text-xs font-semibold cursor-pointer">
          Publish to Public Updates
        </button>
      </form>

      <div className="space-y-3">
        {news.map((n) => (
          <div key={n.id} className={cn('rounded-2xl border p-4 flex items-center justify-between', light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#0B1430] border-[#38BDF8]/18')}>
            <div>
              <p className="font-semibold text-sm flex items-center gap-2"><FileText className="w-4 h-4 text-[#38BDF8]" /> {n.title}</p>
              <p className="text-xs opacity-70 mt-1">{n.category} • {n.date}</p>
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
  return (
    <div className="space-y-5">
      <h1 className="font-heading text-2xl font-bold">Posters, Brand Kit &amp; Coverage Assignments</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[
          { title: 'Amphitheatre Noor — Sufi Qawwali Reel', crew: 'Nihaara S. & Zaid K.', slot: 'Day 2 • 14:00' },
          { title: 'Winner Poster Template — Contemporary Luxury', crew: 'Design Desk', slot: 'Temporary Phase 01 Theme' },
        ].map((item) => (
          <div key={item.title} className={cn('rounded-2xl border p-5 space-y-2', light ? 'bg-white border-[#0D0D0D]/12' : 'bg-[#0B1430] border-[#38BDF8]/18')}>
            <Sparkles className="w-5 h-5 text-[#38BDF8]" />
            <h3 className="font-heading font-bold">{item.title}</h3>
            <p className="text-xs opacity-70">{item.crew} • {item.slot}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
