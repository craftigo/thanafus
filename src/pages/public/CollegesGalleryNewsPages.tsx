import React, { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { MapPin, Search, Trophy, Users } from 'lucide-react'
import { useFestStore } from '@/store/useFestStore'
import { collegeGateway, gatewayShort } from '@/utils/gateways'
import { StatusBadge } from '@/components/ui/StatusBadge'

export const CollegesDirectoryPage: React.FC = () => {
  const colleges = useFestStore((s) => s.colleges)
  const [query, setQuery] = useState('')
  const filtered = colleges.filter(
    (c) =>
      c.name.toLowerCase().includes(query.toLowerCase()) ||
      c.city.toLowerCase().includes(query.toLowerCase()) ||
      c.code.toLowerCase().includes(query.toLowerCase())
  )

  return (
    <section className="mx-auto max-w-[1440px] px-4 sm:px-8 py-14 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-[#38BDF8]">50 Affiliated Institutions (Fictional Demo)</p>
          <h1 className="font-heading text-3xl sm:text-5xl font-bold mt-1">Participating Colleges</h1>
        </div>
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#8E8E86]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search college, city, or code..."
            className="w-full rounded-full border border-[#38BDF8]/25 bg-[#17161B] pl-9 pr-4 py-2 text-sm outline-none focus:border-[#38BDF8]"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((col) => (
          <Link
            key={col.id}
            to={`/colleges/${col.id}`}
            className="rounded-2xl border border-[#38BDF8]/18 bg-[#17161B] p-5 hover:border-[#38BDF8]/50 transition space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center font-display font-bold text-sm text-[#F5F2EA]"
                  style={{ backgroundColor: col.crestColor }}
                >
                  {col.shortName.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <p className="text-xs text-[#38BDF8] font-mono">{col.code}</p>
                  <p className="text-xs text-[#8E8E86]">{col.city}, {col.district}</p>
                </div>
              </div>
              <span className="font-display font-bold text-xl text-[#38BDF8]" title={`Gateway rank in ${col.district}`}>
                #{col.rank}
                <span className="block text-[10px] font-semibold text-[#8E8E86]">
                  {gatewayShort(collegeGateway(col))}
                </span>
              </span>
            </div>
            <h2 className="font-heading text-lg font-bold">{col.name}</h2>
            <div className="flex items-center justify-between text-xs text-[#8E8E86] pt-2 border-t border-[#38BDF8]/10">
              <span>Leader: {col.leaderName}</span>
              <span className="text-[#F5F2EA] font-semibold">{col.totalPoints} pts</span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  )
}

export const CollegeDetailPage: React.FC = () => {
  const { id } = useParams()
  const colleges = useFestStore((s) => s.colleges)
  const participants = useFestStore((s) => s.participants)
  const college = colleges.find((c) => c.id === id) ?? colleges[0]
  if (!college) {
    return (
      <section className="mx-auto max-w-[1200px] px-4 sm:px-8 py-14 text-center text-sm text-slate-400">
        No college data available.
      </section>
    )
  }
  const roster = participants.filter((p) => p.collegeId === college.id)

  return (
    <section className="mx-auto max-w-[1200px] px-4 sm:px-8 py-14 space-y-8">
      <Link to="/colleges" className="text-xs text-[#38BDF8] hover:underline">← Back to 50 Colleges</Link>
      <div className="rounded-3xl border border-[#38BDF8]/20 bg-[#17161B] p-6 sm:p-10 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div
              className="w-16 h-16 rounded-2xl flex items-center justify-center font-display font-bold text-xl text-[#F5F2EA]"
              style={{ backgroundColor: college.crestColor }}
            >
              {college.shortName.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <p className="text-xs font-mono text-[#38BDF8]">{college.code}</p>
              <h1 className="font-heading text-2xl sm:text-4xl font-bold">{college.name}</h1>
              <p className="text-sm text-[#8E8E86] flex items-center gap-1.5 mt-1">
                <MapPin className="w-3.5 h-3.5 text-[#38BDF8]" /> {college.city} • {college.district} Zone
              </p>
            </div>
          </div>
          <StatusBadge label={college.status} variant={college.status === 'approved' ? 'green' : 'danger'} />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="rounded-xl bg-[#131216] p-4">
            <p className="text-xs text-[#8E8E86]">Gateway Rank</p>
            <p className="font-display text-3xl font-bold text-[#38BDF8] mt-1">#{college.rank}</p>
            <p className="text-[11px] text-[#8E8E86]">
              of {colleges.filter((c) => collegeGateway(c) === collegeGateway(college)).length} in{' '}
              {gatewayShort(collegeGateway(college))}
            </p>
          </div>
          <div className="rounded-xl bg-[#131216] p-4">
            <p className="text-xs text-[#8E8E86]">Net Points</p>
            <p className="font-display text-3xl font-bold mt-1">{college.totalPoints}</p>
          </div>
          <div className="rounded-xl bg-[#131216] p-4">
            <p className="text-xs text-[#8E8E86] flex items-center gap-1"><Trophy className="w-3.5 h-3.5 text-[#38BDF8]" /> Medals</p>
            <p className="text-sm font-semibold mt-2">{college.goldMedals}G / {college.silverMedals}S / {college.bronzeMedals}B</p>
          </div>
          <div className="rounded-xl bg-[#131216] p-4">
            <p className="text-xs text-[#8E8E86] flex items-center gap-1"><Users className="w-3.5 h-3.5 text-[#38BDF8]" /> Contingent</p>
            <p className="text-sm font-semibold mt-2">{roster.length} Demo Artists</p>
          </div>
        </div>
      </div>
    </section>
  )
}

export const GalleryPage: React.FC = () => {
  const albums = useFestStore((s) => s.albums)
  return (
    <section className="mx-auto max-w-[1440px] px-4 sm:px-8 py-14 space-y-8">
      <div>
        <p className="text-xs uppercase tracking-[0.25em] text-[#38BDF8]">Editorial Albums</p>
        <h1 className="font-heading text-3xl sm:text-5xl font-bold mt-1">Festival Gallery</h1>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {albums.map((alb) => (
          <Link
            key={alb.id}
            to={`/gallery/${alb.id}`}
            className="rounded-3xl border border-[#38BDF8]/20 overflow-hidden bg-[#17161B] hover:border-[#38BDF8] transition"
          >
            <div className="h-52 p-6 flex flex-col justify-between" style={{ backgroundColor: alb.coverTone }}>
              <StatusBadge label={alb.category.replace('_', ' ')} variant="gold" />
              <p className="text-xs text-[#F5F2EA]/80">{alb.date} • {alb.photos.length} Featured Frames</p>
            </div>
            <div className="p-6">
              <h2 className="font-heading text-xl font-bold">{alb.title}</h2>
              <p className="text-xs text-[#38BDF8] mt-2">Open album →</p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  )
}

export const GalleryAlbumDetailPage: React.FC = () => {
  const { albumId } = useParams()
  const albums = useFestStore((s) => s.albums)
  const album = albums.find((a) => a.id === albumId) ?? albums[0]
  if (!album) {
    return (
      <section className="mx-auto max-w-[1440px] px-4 sm:px-8 py-14 space-y-4">
        <Link to="/gallery" className="text-xs font-bold text-[#38BDF8] hover:underline">← Back to Gallery</Link>
        <p className="text-sm text-slate-400">No gallery albums published yet.</p>
      </section>
    )
  }

  return (
    <section className="mx-auto max-w-[1440px] px-4 sm:px-8 py-14 space-y-8">
      <Link to="/gallery" className="text-xs text-[#38BDF8] hover:underline">← Back to Gallery</Link>
      <div>
        <p className="text-xs uppercase tracking-[0.25em] text-[#38BDF8]">{album.date}</p>
        <h1 className="font-heading text-3xl sm:text-5xl font-bold mt-1">{album.title}</h1>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {album.photos.map((ph) => (
          <div
            key={ph.id}
            className="rounded-2xl border border-[#38BDF8]/20 p-6 aspect-[4/3] flex flex-col justify-end"
            style={{ background: `linear-gradient(135deg, ${ph.palette[0]}, ${ph.palette[1]})` }}
          >
            <p className="text-xs text-[#38BDF8]">{ph.photographer}</p>
            <h3 className="font-heading text-lg font-bold text-[#F5F2EA]">{ph.title}</h3>
            <p className="text-xs text-[#F5F2EA]/80 mt-1">{ph.caption}</p>
          </div>
        ))}
      </div>
    </section>
  )
}

export const UpdatesPage: React.FC = () => {
  const news = useFestStore((s) => s.news)
  return (
    <section className="mx-auto max-w-[1440px] px-4 sm:px-8 py-14 space-y-8">
      <div>
        <p className="text-xs uppercase tracking-[0.25em] text-[#38BDF8]">News &amp; Announcements</p>
        <h1 className="font-heading text-3xl sm:text-5xl font-bold mt-1">Latest Updates</h1>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {news.map((item) => (
          <Link
            key={item.id}
            to={`/news/${item.id}`}
            className="rounded-2xl border border-[#38BDF8]/20 bg-[#17161B] p-6 space-y-3 hover:border-[#38BDF8] transition"
          >
            <div className="flex items-center justify-between text-xs text-[#38BDF8]">
              <span>{item.category}</span>
              <span className="text-[#8E8E86]">{item.date}</span>
            </div>
            <h2 className="font-heading text-xl font-bold">{item.title}</h2>
            <p className="text-sm text-[#8E8E86]">{item.summary}</p>
          </Link>
        ))}
      </div>
    </section>
  )
}

export const NewsDetailPage: React.FC = () => {
  const { id } = useParams()
  const news = useFestStore((s) => s.news)
  const item = news.find((n) => n.id === id) ?? news[0]
  if (!item) {
    return (
      <section className="mx-auto max-w-[900px] px-4 sm:px-8 py-14 space-y-4">
        <Link to="/updates" className="text-xs font-bold text-[#38BDF8] hover:underline">← Back to Updates</Link>
        <p className="text-sm text-slate-400">No updates published yet.</p>
      </section>
    )
  }

  return (
    <section className="mx-auto max-w-[900px] px-4 sm:px-8 py-14 space-y-6">
      <Link to="/updates" className="text-xs text-[#38BDF8] hover:underline">← Back to Updates</Link>
      <div className="rounded-3xl border border-[#38BDF8]/20 bg-[#17161B] p-8 space-y-4">
        <StatusBadge label={item.category} variant="gold" />
        <h1 className="font-heading text-3xl sm:text-4xl font-bold">{item.title}</h1>
        <p className="text-xs text-[#8E8E86]">By {item.author} • {item.date}</p>
        <p className="text-base text-[#F5F2EA]/90 leading-relaxed pt-2">{item.content}</p>
      </div>
    </section>
  )
}
