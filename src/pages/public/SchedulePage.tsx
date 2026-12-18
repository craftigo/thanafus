import React, { useMemo, useState } from 'react'
import { Clock, MapPin, Radio, Search } from 'lucide-react'
import { useFestStore } from '@/store/useFestStore'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { cellTimes, gatewayDay, slotPhase, venueOptions } from '@/lib/scheduleEngine'
import { GATEWAYS, gatewayShort } from '@/utils/gateways'
import { cn } from '@/utils/cn'
import type { ProgramCategoryGroup } from '@/types'

const CATEGORY_GROUPS: ProgramCategoryGroup[] = ['Juniors', 'Seniors', 'General']

export const SchedulePage: React.FC = () => {
  const programs = useFestStore((s) => s.programs)
  const settings = useFestStore((s) => s.scheduleSettings)

  const [gateway, setGateway] = useState<string>(GATEWAYS[0])
  const [category, setCategory] = useState<'all' | ProgramCategoryGroup>('all')
  const [venueId, setVenueId] = useState('all')
  const [query, setQuery] = useState('')

  const day = gatewayDay(settings, gateway)
  const gatewayVenues = useMemo(() => venueOptions(settings, gateway), [settings, gateway])

  // The public page only ever sees what the admin published.
  const published = useMemo(
    () => programs.filter((program) => program.status === 'Published' && program.placement !== null),
    [programs],
  )
  const forGateway = published.filter((program) => program.gateway === gateway)

  const visible = forGateway.filter((program) => {
    if (category !== 'all' && program.categoryGroup !== category) return false
    if (venueId !== 'all' && program.placement?.venueId !== venueId) return false
    return true
  })

  const needle = query.trim().toLowerCase()
  const matchesSearch = (program: { title: string; collegeName: string }) =>
    needle.length > 0 && `${program.title} ${program.collegeName}`.toLowerCase().includes(needle)

  const venueName = (id: string) => settings.venues.find((venue) => venue.id === id)?.name ?? id
  const usedVenues = gatewayVenues.filter((venue) =>
    visible.some((program) => program.placement?.venueId === venue.id),
  )

  return (
    <section className="mx-auto max-w-[1440px] space-y-8 px-4 py-14 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-[#38BDF8]">Gateway Timetable</p>
          <h1 className="mt-1 font-heading text-3xl font-bold sm:text-5xl">Festival Schedule</h1>
          <p className="mt-2 text-sm text-[#8E8E86]">
            {gatewayShort(gateway)} runs on {day.dateLabel}, in three slots across the gateway's venues.
          </p>
        </div>
        <div className="rounded-2xl border border-[#38BDF8]/20 bg-[#0B1430] px-4 py-3 text-right">
          <p className="text-[10px] uppercase tracking-[0.2em] text-[#8E8E86]">Published programs</p>
          <p className="font-heading text-2xl font-bold">{forGateway.length}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {GATEWAYS.map((each) => {
          const meta = gatewayDay(settings, each)
          const active = each === gateway
          return (
            <button
              key={each}
              type="button"
              onClick={() => {
                setGateway(each)
                setVenueId('all')
              }}
              className={cn(
                'rounded-full px-4 py-2 text-xs font-semibold cursor-pointer',
                active
                  ? 'bg-[#38BDF8] text-[#090D1F]'
                  : 'border border-[#38BDF8]/25 text-[#8E8E86]',
              )}
            >
              {gatewayShort(each)} · {meta.dateLabel}
            </button>
          )
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setCategory('all')}
          className={cn(
            'rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer',
            category === 'all' ? 'bg-[#F4A629] text-[#0D0D0D]' : 'border border-[#38BDF8]/25 text-[#8E8E86]',
          )}
        >
          All categories
        </button>
        {CATEGORY_GROUPS.map((group) => (
          <button
            key={group}
            type="button"
            onClick={() => setCategory(group)}
            className={cn(
              'rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer',
              category === group
                ? 'bg-[#F4A629] text-[#0D0D0D]'
                : 'border border-[#38BDF8]/25 text-[#8E8E86]',
            )}
          >
            {group}
          </button>
        ))}
        <select
          value={venueId}
          onChange={(event) => setVenueId(event.target.value)}
          aria-label="Filter by venue"
          className="rounded-full border border-[#38BDF8]/25 bg-[#0B1430] px-4 py-2 text-xs outline-none"
        >
          <option value="all">All venues</option>
          {gatewayVenues.map((venue) => (
            <option key={venue.id} value={venue.id}>
              {venue.name}
            </option>
          ))}
        </select>
        <div className="relative w-full sm:ml-auto sm:w-72">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8E8E86]" />
          <input
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search your college or program"
            className="w-full rounded-full border border-[#38BDF8]/25 bg-[#0B1430] py-2 pl-9 pr-4 text-sm outline-none focus:border-[#38BDF8]"
          />
        </div>
      </div>

      {forGateway.length === 0 ? (
        <div className="rounded-3xl border border-[#38BDF8]/20 bg-[#0B1430] p-10 text-center">
          <Clock className="mx-auto h-6 w-6 text-[#38BDF8]" />
          <p className="mt-3 font-heading text-lg font-bold">Not published yet</p>
          <p className="mt-1 text-sm text-[#8E8E86]">
            The {gatewayShort(gateway)} schedule goes live here as soon as the organisers publish it.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {settings.slots.map((meta) => {
            const inSlot = visible.filter((program) => program.placement?.slot === meta.slot)
            const phase = slotPhase(settings, gateway, meta.slot)
            return (
              <div key={meta.slot} className="space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#38BDF8]/15 pb-2">
                  <div className="flex items-center gap-3">
                    <h2 className="font-heading text-xl font-bold">{meta.label}</h2>
                    {phase === 'live' && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FF4D2E] px-2.5 py-0.5 text-[10px] font-bold uppercase text-white">
                        <Radio className="h-3 w-3 animate-pulse" /> Live
                      </span>
                    )}
                    {phase === 'upcoming' && <StatusBadge label="Upcoming" variant="gold" />}
                  </div>
                  <span className="text-xs text-[#8E8E86]">
                    {meta.start} – {meta.end} · {inSlot.length} program{inSlot.length === 1 ? '' : 's'}
                  </span>
                </div>

                {inSlot.length === 0 ? (
                  <p className="text-xs text-[#8E8E86]">No published programs in this slot.</p>
                ) : (
                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {(usedVenues.length > 0 ? usedVenues : gatewayVenues).map((venue) => {
                      const times = cellTimes(
                        inSlot.filter((program) => program.placement?.venueId === venue.id),
                        meta.slot,
                        settings,
                      )
                      const cards = inSlot
                        .filter((program) => program.placement?.venueId === venue.id)
                        .sort((a, b) => (times.get(a.id)?.position ?? 0) - (times.get(b.id)?.position ?? 0))
                      if (cards.length === 0) return null
                      return (
                        <div
                          key={venue.id}
                          className="rounded-2xl border border-[#38BDF8]/18 bg-[#0B1430] p-4 space-y-3"
                        >
                          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#38BDF8]">
                            <MapPin className="h-3.5 w-3.5" /> {venue.name}
                          </p>
                          {cards.map((program) => {
                            const highlighted = matchesSearch(program)
                            const time = times.get(program.id)
                            return (
                              <div
                                key={program.id}
                                className={cn(
                                  'rounded-xl border border-[#38BDF8]/15 bg-[#070D1F] p-3 space-y-1.5 transition',
                                  needle.length > 0 && !highlighted && 'opacity-45',
                                  highlighted && 'border-[#F4A629] ring-1 ring-[#F4A629]/60',
                                )}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    {time && (
                                      <p className="text-[10px] font-mono uppercase tracking-wide text-[#38BDF8]">
                                        {time.start} – {time.end}
                                      </p>
                                    )}
                                    <h3 className="font-heading text-sm font-bold leading-snug">
                                      {program.title}
                                    </h3>
                                  </div>
                                  {program.type === 'Custom' && (
                                    <StatusBadge label="Custom" variant="gold" />
                                  )}
                                </div>
                                <p className="text-[11px] text-[#8E8E86]">
                                  {program.collegeName} · {program.categoryGroup} · {program.type}
                                  {' · '}
                                  {program.durationMinutes ?? program.durationSlots * 30} min
                                </p>
                                {program.pinnedSlot !== null && (
                                  <StatusBadge label="Pinned slot" variant="terracotta" />
                                )}
                              </div>
                            )
                          })}
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      <p className="text-[11px] text-[#8E8E86]">
        Venues in play:{' '}
        {usedVenues.length > 0
          ? usedVenues.map((venue) => venueName(venue.id)).join(' · ')
          : 'to be announced'}
      </p>
    </section>
  )
}
