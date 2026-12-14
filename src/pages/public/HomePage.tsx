import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import {
  ArrowRight,
  Compass,
  Flame,
  Infinity as InfinityIcon,
  Mic,
  Palette,
  Radio,
  Sparkles,
  Trophy,
  Wifi,
  Zap,
} from 'lucide-react'
import { ThanafusLogo } from '@/components/ThanafusLogo'
import { Marquee, ScrollReveal } from '@/components/motion/MotionPrimitives'

const FUNNY_1G_QUOTES = [
  'Buffering? Never heard of it in Hifz & Dawa! ⚡',
  'Who needs 5G when 1G runs on Unlimited Brainpower? 🧠',
  'Warning: Stage energy exceeding 1000 Mbps! 🔥',
  '1G = 1st Generation Vibes. Zero lag, pure talent! ✨',
  'Unlimited Data unlocked — chai & stage mic ready! ☕🎤',
]

export const HomePage: React.FC = () => {
  const [boostCount, setBoostCount] = useState(0)
  const [sparks, setSparks] = useState<{ id: number; emoji: string; x: number }[]>([])
  const [vibes, setVibes] = useState({ hifz: 108, dawa: 114, stage: 92, arts: 87 })
  const [activeThemeIdx, setActiveThemeIdx] = useState(0)

  const signalLevel = Math.min(5, 1 + Math.floor(boostCount / 2))
  const isUnlimited = boostCount >= 8
  const quote = FUNNY_1G_QUOTES[boostCount % FUNNY_1G_QUOTES.length]

  const handleBoost = () => {
    setBoostCount((c) => c + 1)
    const emojis = ['⚡', '📡', '🔥', '✨', '🏆']
    const id = Date.now() + Math.random()
    const emoji = emojis[Math.floor(Math.random() * emojis.length)]
    const x = Math.floor(Math.random() * 80) - 40
    setSparks((prev) => [...prev.slice(-8), { id, emoji, x }])
    setTimeout(() => {
      setSparks((prev) => prev.filter((s) => s.id !== id))
    }, 900)
  }

  const handleVibe = (key: keyof typeof vibes) => {
    setVibes((prev) => ({ ...prev, [key]: prev[key] + 1 }))
  }

  const themePillars = [
    {
      num: '01',
      title: '1G = First-Gen Roots',
      subtitle: 'Pure Signal, Zero Noise',
      desc: 'In a distracted 5G world, 1G celebrates grounded sincerity, deep scholarship, and authentic voices.',
      color: '#1E2A78',
      icon: Compass,
    },
    {
      num: '02',
      title: 'Unlimited Data',
      subtitle: 'No Cap on Creativity',
      desc: 'From Qiraath & Arabic Khutbah to digital art and debates — talent streams at full bandwidth.',
      color: '#E85432',
      icon: InfinityIcon,
    },
    {
      num: '03',
      title: 'Zero-Latency Fair Play',
      subtitle: 'Anonymous Code Letters',
      desc: 'Every stage & off-stage entry competes behind blind code letters with instant live scoreboard sync.',
      color: '#1D9FD8',
      icon: Zap,
    },
    {
      num: '04',
      title: 'Connected Campus',
      subtitle: '2026–27 Fest Edition',
      desc: 'Two sectors, dozens of colleges, QR-verified ID passes, and one unforgettable celebration.',
      color: '#F5A623',
      icon: Wifi,
    },
  ]

  return (
    <div className="min-h-screen bg-[#070D1F] text-white overflow-hidden">
      {/* ── HERO: SLEEK DARK BENTO SHOWCASE ── */}
      <section className="relative pt-14 pb-20 sm:pt-20 sm:pb-28 px-4 sm:px-6">
        <motion.div
          animate={{ y: [0, -18, 0], scale: [1, 1.08, 1] }}
          transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute -top-24 left-1/4 w-96 h-96 rounded-full bg-[#1D9FD8]/25 blur-[110px]"
        />
        <motion.div
          animate={{ y: [0, 20, 0], x: [0, -15, 0] }}
          transition={{ duration: 8.5, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute top-16 right-1/5 w-96 h-96 rounded-full bg-[#E85432]/20 blur-[110px]"
        />
        <div className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 w-[38rem] h-48 rounded-full bg-[#F5A623]/10 blur-[100px]" />

        <div className="max-w-[1220px] mx-auto relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          {/* Left Copy */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55 }}
            className="lg:col-span-7 space-y-6"
          >
            <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-white/5 border border-white/15 backdrop-blur-md">
              <Radio className="w-3.5 h-3.5 text-[#E85432] animate-ping" />
              <span className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#38BDF8]">
                TANAFUS Inter-Collegiate Fest 2026–27
              </span>
            </div>

            <h1 className="text-4xl sm:text-6xl font-black tracking-tight leading-[1.05]">
              <span className="bg-gradient-to-r from-white via-[#38BDF8] to-[#F5A623] bg-clip-text text-transparent">
                THANAFUS 7.0
              </span>
              <span className="block text-2xl sm:text-4xl font-extrabold mt-3 text-slate-200">
                Unlimited Data :{' '}
                <span className="text-[#E85432] underline decoration-[#F5A623]/60 underline-offset-8">
                  1G Support
                </span>
              </span>
            </h1>

            <p className="text-sm sm:text-base text-slate-300 max-w-xl leading-relaxed">
              The 7th edition of Darussalam&apos;s flagship inter-collegiate fest — powered by pure 1G sincerity,
              unlimited creative bandwidth, and high-voltage campus spirit.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <Link
                to="/leaderboard"
                className="px-6 py-3.5 rounded-2xl bg-gradient-to-r from-[#E85432] to-[#F5A623] text-[#090D1F] text-sm font-black flex items-center gap-2 shadow-[0_0_30px_rgba(232,84,50,0.4)] hover:scale-[1.03] transition-transform"
              >
                <Trophy className="w-4 h-4" />
                Live Scoreboard
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/admin/id-cards"
                className="px-6 py-3.5 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-sm font-bold flex items-center gap-2 backdrop-blur-md transition-all hover:scale-[1.02]"
              >
                <Sparkles className="w-4 h-4 text-[#38BDF8]" />
                ID Card Designer
              </Link>
            </div>
          </motion.div>

          {/* Right: Animated Logo + Interactive 1G Signal Booster */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            whileHover={{ y: -6 }}
            transition={{ duration: 0.55, delay: 0.1 }}
            className="lg:col-span-5"
          >
            <div className="relative rounded-3xl bg-gradient-to-br from-white/10 to-white/[0.03] backdrop-blur-2xl border border-white/15 p-6 sm:p-8 shadow-2xl space-y-6">
              <div className="flex justify-center">
                <ThanafusLogo size="hero" />
              </div>

              {/* Fun Interactive 1G Signal Booster */}
              <div className="rounded-2xl bg-[#090D1F]/80 border border-white/10 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    1G Signal Strength
                  </span>
                  <span
                    className={`text-xs font-black px-2.5 py-0.5 rounded-full ${
                      isUnlimited
                        ? 'bg-[#F5A623] text-[#090D1F] animate-bounce'
                        : 'bg-[#1D9FD8]/20 text-[#38BDF8]'
                    }`}
                  >
                    {isUnlimited ? '∞ UNLIMITED DATA' : `1G LEVEL ${signalLevel}/5`}
                  </span>
                </div>

                {/* Animated Signal Bars */}
                <div className="flex items-end gap-1.5 h-9 px-1">
                  {[1, 2, 3, 4, 5].map((bar) => (
                    <div
                      key={bar}
                      className={`flex-1 rounded-full transition-all duration-300 ${
                        bar <= signalLevel
                          ? bar === 5
                            ? 'bg-gradient-to-t from-[#E85432] to-[#F5A623] shadow-[0_0_12px_rgba(245,166,35,0.7)]'
                            : 'bg-gradient-to-t from-[#1E2A78] to-[#1D9FD8]'
                          : 'bg-white/10'
                      }`}
                      style={{ height: `${bar * 18 + 10}%` }}
                    />
                  ))}
                </div>

                <p className="text-xs text-blue-200 min-h-[2rem] flex items-center">{quote}</p>

                <div className="relative">
                  {sparks.map((s) => (
                    <span
                      key={s.id}
                      className="pointer-events-none absolute -top-6 left-1/2 text-lg animate-ping"
                      style={{ transform: `translateX(${s.x}px)` }}
                    >
                      {s.emoji}
                    </span>
                  ))}
                  <button
                    type="button"
                    onClick={handleBoost}
                    className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#1E2A78] via-[#1D9FD8] to-[#E85432] text-white text-xs font-extrabold flex items-center justify-center gap-2 hover:brightness-110 active:scale-95 transition-all shadow-lg cursor-pointer"
                  >
                    <Zap className="w-4 h-4 text-[#F5A623]" />
                    Tap to Boost 1G Signal ({boostCount})
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ── ANIMATED MARQUEE ── */}
      <div className="bg-gradient-to-r from-[#1E2A78] via-[#E85432] to-[#1D9FD8] py-3 border-y border-white/15">
        <Marquee
          items={[
            'THANAFUS 7.0',
            'UNLIMITED DATA : 1G SUPPORT',
            'INTER-COLLEGIATE FEST 2026–27',
            'HIFZ & DAWA SECTORS',
            'ZERO BUFFERING, FULL ENERGY',
          ]}
          className="text-xs font-black uppercase tracking-[0.22em] text-white"
        />
      </div>

      {/* ── THEME CONCEPT: BENTO GRID ── */}
      <section className="max-w-[1220px] mx-auto px-4 sm:px-6 py-20 space-y-10">
        <ScrollReveal>
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <span className="text-xs font-extrabold uppercase tracking-[0.25em] text-[#F5A623]">
              The Theme Concept
            </span>
            <h2 className="text-3xl sm:text-4xl font-black">
              Why <span className="text-[#38BDF8]">Unlimited Data</span> :{' '}
              <span className="text-[#E85432]">1G Support</span>?
            </h2>
            <p className="text-sm text-slate-400">
              Click any card to spotlight a pillar of THANAFUS 7.0.
            </p>
          </div>
        </ScrollReveal>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {themePillars.map((item, idx) => {
            const Icon = item.icon
            const active = activeThemeIdx === idx
            return (
              <motion.div
                key={item.num}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.35, delay: idx * 0.08 }}
                whileHover={{ y: -8, scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setActiveThemeIdx(idx)}
                className={`cursor-pointer rounded-3xl p-6 border transition-colors duration-300 flex flex-col justify-between gap-4 ${
                  active
                    ? 'bg-white/10 border-[#F5A623] shadow-[0_20px_40px_-15px_rgba(29,159,216,0.35)]'
                    : 'bg-white/[0.04] border-white/10 hover:bg-white/[0.08]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div
                    className="w-11 h-11 rounded-2xl flex items-center justify-center text-white shadow-lg"
                    style={{ backgroundColor: item.color }}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-2xl font-black text-white/15">{item.num}</span>
                </div>
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#38BDF8]">
                    {item.subtitle}
                  </div>
                  <h3 className="text-lg font-extrabold text-white">{item.title}</h3>
                  <p className="text-xs text-slate-300 leading-relaxed">{item.desc}</p>
                </div>
              </motion.div>
            )
          })}
        </div>
      </section>

      {/* ── FUN FEST VIBE CHECK REACTION BAR ── */}
      <section className="max-w-[1000px] mx-auto px-4 sm:px-6 pb-24">
        <ScrollReveal>
          <div className="rounded-3xl bg-gradient-to-r from-[#131B54] via-[#1E2A78] to-[#131B54] border border-white/15 p-6 sm:p-8 text-center space-y-5 shadow-2xl">
            <div className="space-y-1">
              <span className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#F5A623]">
                Live Campus Hype
              </span>
              <h3 className="text-xl sm:text-2xl font-black">Drop Your 1G Fest Vibe!</h3>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => handleVibe('hifz')}
                className="px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-[#E85432] border border-white/15 text-xs font-extrabold flex items-center gap-2 transition-all active:scale-90 cursor-pointer"
              >
                <Flame className="w-4 h-4 text-[#F5A623]" />
                Hifz Squad
                <span className="px-2 py-0.5 rounded-full bg-black/30 text-[#F5A623]">{vibes.hifz}</span>
              </button>

              <button
                type="button"
                onClick={() => handleVibe('dawa')}
                className="px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-[#1D9FD8] border border-white/15 text-xs font-extrabold flex items-center gap-2 transition-all active:scale-90 cursor-pointer"
              >
                <Zap className="w-4 h-4 text-[#38BDF8]" />
                Dawa Legends
                <span className="px-2 py-0.5 rounded-full bg-black/30 text-[#38BDF8]">{vibes.dawa}</span>
              </button>

              <button
                type="button"
                onClick={() => handleVibe('stage')}
                className="px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-[#F5A623] hover:text-[#090D1F] border border-white/15 text-xs font-extrabold flex items-center gap-2 transition-all active:scale-90 cursor-pointer"
              >
                <Mic className="w-4 h-4 text-[#E85432]" />
                Stage Kings
                <span className="px-2 py-0.5 rounded-full bg-black/30">{vibes.stage}</span>
              </button>

              <button
                type="button"
                onClick={() => handleVibe('arts')}
                className="px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-emerald-500 border border-white/15 text-xs font-extrabold flex items-center gap-2 transition-all active:scale-90 cursor-pointer"
              >
                <Palette className="w-4 h-4 text-emerald-300" />
                Off-Stage Wizards
                <span className="px-2 py-0.5 rounded-full bg-black/30">{vibes.arts}</span>
              </button>
            </div>
          </div>
        </ScrollReveal>
      </section>
    </div>
  )
}
