import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Calendar, Pause, Play, Radio, Search, Trophy, UserCheck } from 'lucide-react'
import { useFestStore } from '@/store/useFestStore'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { collegeGateway, gatewayShort } from '@/utils/gateways'

export const TvDisplayPage: React.FC = () => {
  const colleges = useFestStore((s) => s.colleges)
  const schedule = useFestStore((s) => s.schedule)
  const events = useFestStore((s) => s.events)
  const venues = useFestStore((s) => s.venues)
  const announcements = useFestStore((s) => s.announcements)

  const [slide, setSlide] = useState(0)
  const [autoRotate, setAutoRotate] = useState(true)
  const [intervalSec, setIntervalSec] = useState(8)

  useEffect(() => {
    if (!autoRotate) return
    const id = setInterval(() => setSlide((s) => (s + 1) % 3), intervalSec * 1000)
    return () => clearInterval(id)
  }, [autoRotate, intervalSec])

  const ongoing = schedule.filter((s) => s.status === 'ongoing')
  const upcoming = schedule.filter((s) => s.status === 'scheduled').slice(0, 4)

  return (
    <div className="min-h-screen bg-[#0B1412] text-[#F5F2EA] p-4 sm:p-8 flex flex-col justify-between">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#38BDF8]/20 pb-4">
        <div className="flex items-center gap-4">
          <Link to="/" className="rounded-full border border-[#38BDF8]/30 p-2 text-[#38BDF8] hover:bg-[#38BDF8]/10">
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <span className="font-display text-2xl font-extrabold tracking-[0.2em] text-[#38BDF8]">THANAFUS 2026</span>
            <p className="text-xs text-[#8E8E86]">16:9 Stage Broadcast Display (Demo)</p>
          </div>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#38BDF8]/30 px-3 py-1.5 text-[#38BDF8] cursor-pointer"
          >
            {autoRotate ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {autoRotate ? 'Rotating' : 'Paused'}
          </button>
          <select
            value={intervalSec}
            onChange={(e) => setIntervalSec(Number(e.target.value))}
            aria-label="Rotation interval"
            className="rounded-full border border-[#38BDF8]/30 bg-[#17161B] px-3 py-1.5"
          >
            <option value={5}>5s</option>
            <option value={8}>8s</option>
            <option value={15}>15s</option>
          </select>
          <div className="flex gap-1">
            {[0, 1, 2].map((i) => (
              <button
                key={i}
                type="button"
                onClick={() => setSlide(i)}
                className={`px-3 py-1.5 rounded-full cursor-pointer ${slide === i ? 'bg-[#38BDF8] text-[#111015] font-semibold' : 'bg-[#17161B] text-[#8E8E86]'}`}
              >
                {i === 0 ? 'Leaderboard' : i === 1 ? 'Live Stages' : 'Results'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main 16:9 Content */}
      <div className="my-auto py-8 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 rounded-3xl border border-[#38BDF8]/25 bg-[#17161B] p-6 sm:p-8">
          {slide === 0 && (
            <div className="space-y-5">
              <h2 className="font-heading text-3xl font-bold flex items-center gap-3 text-[#38BDF8]">
                <Trophy className="w-7 h-7" /> Top 8 by Points — ranked inside each gateway
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {colleges.slice(0, 8).map((c) => (
                  <div key={c.id} className="rounded-2xl bg-[#131216] border border-[#38BDF8]/15 p-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="font-display text-2xl font-bold text-[#38BDF8]">#{c.rank}</span>
                      <div>
                        <p className="font-heading font-semibold">{c.shortName}</p>
                        <p className="text-xs text-[#8E8E86]">{c.city} · {gatewayShort(collegeGateway(c))} rank</p>
                      </div>
                    </div>
                    <span className="font-display text-2xl font-bold">{c.totalPoints}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          {slide === 1 && (
            <div className="space-y-5">
              <h2 className="font-heading text-3xl font-bold flex items-center gap-3 text-[#E5987B]">
                <Radio className="w-7 h-7 animate-pulse" /> Active &amp; Upcoming Stages
              </h2>
              <div className="space-y-3">
                {ongoing.map((s) => {
                  const ev = events.find((e) => e.id === s.eventId)
                  const ven = venues.find((v) => v.id === s.venueId)
                  return (
                    <div key={s.id} className="rounded-2xl bg-[#FF4D2E]/15 border border-[#FF4D2E]/40 p-5 flex items-center justify-between">
                      <div>
                        <p className="text-xs uppercase tracking-widest text-[#E5987B]">ON STAGE NOW • {ven?.name}</p>
                        <h3 className="font-heading text-2xl font-bold mt-1">{ev?.title}</h3>
                        <p className="text-sm text-[#F5F2EA]/80 mt-1">{s.stageCallMessage}</p>
                      </div>
                      <span className="font-mono text-lg">{s.startTime}–{s.endTime}</span>
                    </div>
                  )
                })}
                {upcoming.slice(0, 2).map((s) => {
                  const ev = events.find((e) => e.id === s.eventId)
                  const ven = venues.find((v) => v.id === s.venueId)
                  return (
                    <div key={s.id} className="rounded-2xl bg-[#131216] border border-[#38BDF8]/15 p-4 flex items-center justify-between">
                      <div>
                        <p className="text-xs text-[#38BDF8]">NEXT • Day {s.day} • {ven?.name}</p>
                        <p className="font-heading text-lg font-semibold">{ev?.title}</p>
                      </div>
                      <span className="text-sm text-[#8E8E86]">{s.startTime}</span>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
          {slide === 2 && (
            <div className="space-y-5">
              <h2 className="font-heading text-3xl font-bold text-[#38BDF8]">Latest Published Events</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {events.filter((e) => e.resultsPublished).map((e) => (
                  <div key={e.id} className="rounded-2xl bg-[#131216] border border-[#38BDF8]/20 p-5">
                    <span className="text-xs font-mono text-[#38BDF8]">{e.code}</span>
                    <h3 className="font-heading text-xl font-bold mt-1">{e.title}</h3>
                    <StatusBadge label="Results Declared" variant="green" className="mt-3" />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-4 rounded-3xl border border-[#38BDF8]/20 bg-[#17161B] p-6 space-y-4">
          <h3 className="font-heading text-xl font-bold text-[#38BDF8]">Stage Calls &amp; Notices</h3>
          {announcements.map((a) => (
            <div key={a.id} className="rounded-2xl bg-[#131216] p-4 border border-[#38BDF8]/15">
              <p className="font-semibold text-sm">{a.title}</p>
              <p className="text-xs text-[#8E8E86] mt-1">{a.message}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Ticker */}
      <div className="border-t border-[#38BDF8]/20 pt-3 flex items-center justify-between text-xs text-[#8E8E86]">
        <span>THANAFUS Phase 01 Demo Broadcast</span>
        <span>50 Affiliated Colleges • Fictional Live Feed</span>
      </div>
    </div>
  )
}

export const KioskModePage: React.FC = () => {
  const events = useFestStore((s) => s.events)
  const colleges = useFestStore((s) => s.colleges)
  const participants = useFestStore((s) => s.participants)
  const [tab, setTab] = useState<'chest' | 'events' | 'colleges'>('chest')
  const [query, setQuery] = useState('TH-101')

  const matchedParticipant = participants.find(
    (p) =>
      p.chestNumber.toLowerCase() === query.trim().toLowerCase() ||
      p.fullName.toLowerCase().includes(query.trim().toLowerCase())
  )

  return (
    <div className="min-h-screen bg-[#131216] text-[#F5F2EA] p-4 sm:p-8">
      <div className="mx-auto max-w-[1100px] space-y-8">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.25em] text-[#38BDF8]">Touchscreen Public Terminal (Demo)</p>
            <h1 className="font-heading text-3xl sm:text-4xl font-bold">THANAFUS Kiosk</h1>
          </div>
          <Link to="/" className="rounded-full border border-[#38BDF8]/35 px-4 py-2 text-xs text-[#38BDF8]">
            ← Exit Kiosk
          </Link>
        </div>

        <div className="grid grid-cols-3 gap-3">
          {[
            { id: 'chest', label: 'Chest Number Lookup', icon: UserCheck },
            { id: 'events', label: 'Events & Schedule', icon: Calendar },
            { id: 'colleges', label: 'College Standings', icon: Trophy },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id as 'chest' | 'events' | 'colleges')
                setQuery(t.id === 'chest' ? 'TH-101' : '')
              }}
              className={`rounded-2xl p-5 text-left border transition cursor-pointer ${
                tab === t.id
                  ? 'bg-[#38BDF8] text-[#111015] border-[#38BDF8]'
                  : 'bg-[#17161B] border-[#38BDF8]/20 text-[#F5F2EA]'
              }`}
            >
              <t.icon className="w-6 h-6 mb-2" />
              <p className="font-heading font-bold text-base sm:text-lg">{t.label}</p>
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-[#8E8E86]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              tab === 'chest'
                ? 'Enter Chest Number (e.g. TH-101, TH-102) or Name...'
                : tab === 'events'
                  ? 'Search event title or code...'
                  : 'Search college name...'
            }
            className="w-full rounded-2xl border border-[#38BDF8]/30 bg-[#17161B] pl-12 pr-4 py-4 text-lg outline-none focus:border-[#38BDF8]"
          />
        </div>

        {tab === 'chest' && (
          <div className="rounded-3xl border border-[#38BDF8]/25 bg-[#17161B] p-6 sm:p-8">
            {matchedParticipant ? (
              <div className="flex flex-wrap items-center justify-between gap-6">
                <div className="space-y-1">
                  <StatusBadge label={matchedParticipant.chestNumber} variant="gold" />
                  <h2 className="font-heading text-3xl font-bold mt-2">{matchedParticipant.fullName}</h2>
                  <p className="text-sm text-[#8E8E86]">
                    {colleges.find((c) => c.id === matchedParticipant.collegeId)?.name} • {matchedParticipant.course}
                  </p>
                </div>
                <div className="text-right">
                  <StatusBadge
                    label={matchedParticipant.checkedIn ? 'Checked In at Venue' : 'Not Checked In'}
                    variant={matchedParticipant.checkedIn ? 'green' : 'muted'}
                  />
                  <p className="text-xs text-[#8E8E86] mt-2">Fictional Demo Record</p>
                </div>
              </div>
            ) : (
              <p className="text-center text-[#8E8E86] py-6">Try chest numbers TH-101 through TH-160.</p>
            )}
          </div>
        )}

        {tab === 'events' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {events
              .filter((e) => e.title.toLowerCase().includes(query.toLowerCase()) || e.code.toLowerCase().includes(query.toLowerCase()))
              .slice(0, 6)
              .map((ev) => (
                <div key={ev.id} className="rounded-2xl border border-[#38BDF8]/20 bg-[#17161B] p-5">
                  <span className="text-xs font-mono text-[#38BDF8]">{ev.code}</span>
                  <h3 className="font-heading text-lg font-bold mt-1">{ev.title}</h3>
                  <p className="text-xs text-[#8E8E86] mt-1">Day {ev.day} • {ev.timeSlot}</p>
                </div>
              ))}
          </div>
        )}

        {tab === 'colleges' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {colleges
              .filter((c) => c.name.toLowerCase().includes(query.toLowerCase()))
              .slice(0, 8)
              .map((c) => (
                <div key={c.id} className="rounded-2xl border border-[#38BDF8]/20 bg-[#17161B] p-5 flex items-center justify-between">
                  <div>
                    <p className="font-heading font-bold">{c.name}</p>
                    <p className="text-xs text-[#8E8E86]">{c.city} · {gatewayShort(collegeGateway(c))}</p>
                  </div>
                  <div className="text-right">
                    <span className="font-display text-2xl font-bold text-[#38BDF8]">#{c.rank}</span>
                    <p className="text-xs text-[#8E8E86]">{c.totalPoints} pts</p>
                  </div>
                </div>
              ))}
          </div>
        )}
      </div>
    </div>
  )
}
