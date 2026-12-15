import React, { useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Calendar, Clock, MapPin, Radio, Search, Users } from 'lucide-react'
import { EVENT_CATEGORIES } from '@/data/mock/events'
import { useFestStore } from '@/store/useFestStore'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { cn } from '@/utils/cn'

export const EventsListPage: React.FC = () => {
  const [searchParams] = useSearchParams()
  const events = useFestStore((s) => s.events)
  const venues = useFestStore((s) => s.venues)
  const [category, setCategory] = useState(searchParams.get('category') ?? 'all')
  const [stageFilter, setStageFilter] = useState<'all' | 'stage' | 'off_stage'>('all')
  const [query, setQuery] = useState('')

  const filtered = useMemo(() => {
    return events.filter((ev) => {
      if (category !== 'all' && ev.category !== category) return false
      if (stageFilter !== 'all' && ev.stageType !== stageFilter) return false
      if (query.trim() && !ev.title.toLowerCase().includes(query.toLowerCase()) && !ev.code.toLowerCase().includes(query.toLowerCase())) {
        return false
      }
      return true
    })
  }, [events, category, stageFilter, query])

  return (
    <section className="mx-auto max-w-[1440px] px-4 sm:px-8 py-14 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-[#38BDF8]">Competitions Directory</p>
          <h1 className="font-heading text-3xl sm:text-5xl font-bold mt-1">Festival Events</h1>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#8E8E86]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search event or code..."
            className="w-full rounded-full border border-[#38BDF8]/25 bg-[#0B1430] pl-9 pr-4 py-2 text-sm outline-none focus:border-[#38BDF8]"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setCategory('all')}
          className={cn(
            'rounded-full px-4 py-1.5 text-xs font-medium cursor-pointer',
            category === 'all' ? 'bg-[#38BDF8] text-[#090D1F]' : 'border border-[#38BDF8]/20 text-[#8E8E86]'
          )}
        >
          All Categories
        </button>
        {EVENT_CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCategory(c.id)}
            className={cn(
              'rounded-full px-4 py-1.5 text-xs font-medium cursor-pointer',
              category === c.id ? 'bg-[#38BDF8] text-[#090D1F]' : 'border border-[#38BDF8]/20 text-[#8E8E86]'
            )}
          >
            {c.name}
          </button>
        ))}
        <select
          value={stageFilter}
          onChange={(e) => setStageFilter(e.target.value as 'all' | 'stage' | 'off_stage')}
          aria-label="Filter stage type"
          className="ml-auto rounded-full border border-[#38BDF8]/25 bg-[#0B1430] px-4 py-1.5 text-xs outline-none"
        >
          <option value="all">Stage &amp; Off-Stage</option>
          <option value="stage">Stage Events</option>
          <option value="off_stage">Off-Stage Events</option>
        </select>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((ev) => {
          const venue = venues.find((v) => v.id === ev.venueId)
          return (
            <Link
              key={ev.id}
              to={`/events/${ev.id}`}
              className="rounded-2xl border border-[#38BDF8]/18 bg-[#0B1430] p-6 flex flex-col justify-between hover:border-[#38BDF8]/50 transition"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-[#38BDF8]">{ev.code}</span>
                  <StatusBadge
                    label={ev.status.replace('_', ' ')}
                    variant={ev.status === 'ongoing' ? 'terracotta' : ev.status === 'completed' ? 'green' : 'gold'}
                  />
                </div>
                <h2 className="mt-3 font-heading text-xl font-bold">{ev.title}</h2>
                <p className="mt-1 text-xs uppercase tracking-wider text-[#8E8E86]">
                  {ev.stageType.replace('_', '-')} • {ev.participationType} • {ev.durationMinutes} mins
                </p>
              </div>
              <div className="mt-5 pt-4 border-t border-[#38BDF8]/12 flex items-center justify-between text-xs text-[#8E8E86]">
                <span>Day {ev.day} • {ev.timeSlot}</span>
                <span className="truncate max-w-[140px]">{venue?.name}</span>
              </div>
            </Link>
          )
        })}
      </div>
    </section>
  )
}

export const EventDetailPage: React.FC = () => {
  const { id } = useParams()
  const events = useFestStore((s) => s.events)
  const venues = useFestStore((s) => s.venues)
  const registrations = useFestStore((s) => s.registrations)
  const event = events.find((e) => e.id === id) ?? events[0]
  if (!event) {
    return (
      <section className="mx-auto max-w-[1200px] px-4 sm:px-8 py-14 text-sm text-slate-400">
        No events found.
      </section>
    )
  }
  const venue = venues.find((v) => v.id === event.venueId)
  const regCount = registrations.filter((r) => r.eventId === event.id).length

  return (
    <section className="mx-auto max-w-[1200px] px-4 sm:px-8 py-14 space-y-8">
      <Link to="/events" className="text-xs text-[#38BDF8] hover:underline">← Back to Events</Link>
      <div className="rounded-3xl border border-[#38BDF8]/20 bg-[#0B1430] p-6 sm:p-10 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-mono uppercase tracking-widest text-[#38BDF8]">{event.code} • {event.category.replace('_', ' ')}</span>
          <StatusBadge label={event.status.replace('_', ' ')} variant={event.resultsPublished ? 'green' : 'gold'} />
        </div>
        <h1 className="font-heading text-3xl sm:text-5xl font-bold">{event.title}</h1>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
          <div className="rounded-xl bg-[#070D1F] p-4">
            <p className="text-xs text-[#8E8E86] flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5 text-[#38BDF8]" /> Schedule</p>
            <p className="text-sm font-semibold mt-1">Day {event.day}, {event.timeSlot}</p>
          </div>
          <div className="rounded-xl bg-[#070D1F] p-4">
            <p className="text-xs text-[#8E8E86] flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5 text-[#38BDF8]" /> Venue</p>
            <p className="text-sm font-semibold mt-1">{venue?.name}</p>
          </div>
          <div className="rounded-xl bg-[#070D1F] p-4">
            <p className="text-xs text-[#8E8E86] flex items-center gap-1.5"><Clock className="w-3.5 h-3.5 text-[#38BDF8]" /> Duration</p>
            <p className="text-sm font-semibold mt-1">{event.durationMinutes} Minutes</p>
          </div>
          <div className="rounded-xl bg-[#070D1F] p-4">
            <p className="text-xs text-[#8E8E86] flex items-center gap-1.5"><Users className="w-3.5 h-3.5 text-[#38BDF8]" /> Entries</p>
            <p className="text-sm font-semibold mt-1">{regCount} Registered (Demo)</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4">
          <div className="space-y-3">
            <h2 className="font-heading text-lg font-semibold text-[#38BDF8]">Competition Rules</h2>
            <ul className="space-y-2 text-sm text-[#8E8E86] list-disc pl-5">
              {event.rules.map((r, i) => <li key={i}>{r}</li>)}
            </ul>
          </div>
          <div className="space-y-3">
            <h2 className="font-heading text-lg font-semibold text-[#38BDF8]">Judging Criteria &amp; Points</h2>
            <div className="space-y-2">
              {event.criteria.map((c) => (
                <div key={c.id} className="flex justify-between text-sm rounded-lg bg-[#070D1F] px-3 py-2">
                  <span>{c.name}</span>
                  <span className="text-[#38BDF8] font-semibold">{c.maxScore} pts</span>
                </div>
              ))}
            </div>
            {event.resultsPublished && (
              <Link to={`/results/${event.id}`} className="inline-block mt-2 rounded-full bg-[#38BDF8] text-[#090D1F] px-5 py-2 text-xs font-semibold">
                View Published Results →
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

export const SchedulePage: React.FC = () => {
  const schedule = useFestStore((s) => s.schedule)
  const events = useFestStore((s) => s.events)
  const venues = useFestStore((s) => s.venues)
  const [day, setDay] = useState<number>(0)
  const [venueId, setVenueId] = useState('all')

  const items = schedule
    .filter((s) => (day === 0 || s.day === day) && (venueId === 'all' || s.venueId === venueId))
    .map((s) => ({
      slot: s,
      event: events.find((e) => e.id === s.eventId),
      venue: venues.find((v) => v.id === s.venueId),
    }))

  return (
    <section className="mx-auto max-w-[1440px] px-4 sm:px-8 py-14 space-y-8">
      <div>
        <p className="text-xs uppercase tracking-[0.25em] text-[#38BDF8]">Master Timetable</p>
        <h1 className="font-heading text-3xl sm:text-5xl font-bold mt-1">Festival Schedule</h1>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {[0, 1, 2, 3, 4].map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => setDay(d)}
            className={cn(
              'rounded-full px-4 py-2 text-xs font-semibold cursor-pointer',
              day === d ? 'bg-[#38BDF8] text-[#090D1F]' : 'border border-[#38BDF8]/25 text-[#8E8E86]'
            )}
          >
            {d === 0 ? 'All 4 Days' : `Day 0${d}`}
          </button>
        ))}
        <select
          value={venueId}
          onChange={(e) => setVenueId(e.target.value)}
          aria-label="Filter by stage"
          className="ml-auto rounded-full border border-[#38BDF8]/25 bg-[#0B1430] px-4 py-2 text-xs outline-none"
        >
          <option value="all">All Stages &amp; Studios</option>
          {venues.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
        </select>
      </div>
      <div className="space-y-3">
        {items.map(({ slot, event, venue }) => (
          <Link
            key={slot.id}
            to={`/events/${event?.id}`}
            className="rounded-2xl border border-[#38BDF8]/18 bg-[#0B1430] p-5 flex flex-wrap items-center justify-between gap-4 hover:border-[#38BDF8]/45 transition"
          >
            <div className="flex items-center gap-5">
              <div className="rounded-xl bg-[#070D1F] px-4 py-2.5 text-center min-w-[110px]">
                <p className="text-[11px] text-[#38BDF8] uppercase">Day 0{slot.day}</p>
                <p className="text-sm font-semibold">{slot.startTime}–{slot.endTime}</p>
              </div>
              <div>
                <h3 className="font-heading text-lg font-bold">{event?.title}</h3>
                <p className="text-xs text-[#8E8E86]">{venue?.name} • {event?.code}</p>
                {slot.stageCallMessage && (
                  <p className="text-xs text-[#E5987B] mt-1">{slot.stageCallMessage}</p>
                )}
              </div>
            </div>
            <StatusBadge
              label={slot.status}
              variant={slot.status === 'ongoing' ? 'terracotta' : slot.status === 'completed' ? 'green' : 'gold'}
            />
          </Link>
        ))}
      </div>
    </section>
  )
}

export const LiveCenterPage: React.FC = () => {
  const schedule = useFestStore((s) => s.schedule)
  const events = useFestStore((s) => s.events)
  const venues = useFestStore((s) => s.venues)
  const announcements = useFestStore((s) => s.announcements)
  const ongoing = schedule.filter((s) => s.status === 'ongoing')

  return (
    <section className="mx-auto max-w-[1440px] px-4 sm:px-8 py-14 space-y-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-[#E5987B] flex items-center gap-2">
            <Radio className="w-4 h-4 animate-pulse" /> Live Stage Pulse (Simulated)
          </p>
          <h1 className="font-heading text-3xl sm:text-5xl font-bold mt-1">Happening Now</h1>
        </div>
        <Link to="/tv" className="rounded-full bg-[#38BDF8] text-[#090D1F] px-5 py-2.5 text-xs font-semibold">
          Launch 16:9 TV Display →
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {ongoing.map((slot) => {
          const ev = events.find((e) => e.id === slot.eventId)
          const ven = venues.find((v) => v.id === slot.venueId)
          return (
            <div key={slot.id} className="rounded-3xl border border-[#FF4D2E]/50 bg-[#0B1430] p-6 space-y-3">
              <StatusBadge label="Live on Stage" variant="terracotta" />
              <h2 className="font-heading text-2xl font-bold">{ev?.title}</h2>
              <p className="text-sm text-[#8E8E86]">{ven?.name} • {slot.startTime} – {slot.endTime}</p>
              {slot.stageCallMessage && (
                <div className="rounded-xl bg-[#FF4D2E]/15 border border-[#FF4D2E]/30 p-3 text-xs text-[#F5F2EA]">
                  <strong>Stage Call:</strong> {slot.stageCallMessage}
                </div>
              )}
            </div>
          )
        })}
      </div>

      <div className="space-y-3">
        <h2 className="font-heading text-2xl font-bold">Live Announcements</h2>
        {announcements.map((a) => (
          <div key={a.id} className="rounded-2xl border border-[#38BDF8]/20 bg-[#0B1430] p-5 flex items-center justify-between gap-4">
            <div>
              <p className="font-semibold text-[#38BDF8]">{a.title}</p>
              <p className="text-sm text-[#8E8E86] mt-1">{a.message}</p>
            </div>
            <span className="text-xs text-[#8E8E86] shrink-0">{a.createdAt}</span>
          </div>
        ))}
      </div>
    </section>
  )
}
