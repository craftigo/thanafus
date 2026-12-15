import React, { useState } from 'react'
import { RotateCcw, Sliders, X } from 'lucide-react'

interface DevAnimationPlaygroundProps {
  intensity: number
  setIntensity: (val: number) => void
  onReplay: () => void
  scrollProgress: number
}

const SECTIONS = [
  { id: 'sec-01', label: '01 Hero' },
  { id: 'sec-02', label: '02 Data' },
  { id: 'sec-03', label: '03 Book' },
  { id: 'sec-04', label: '04 1G' },
  { id: 'sec-05', label: '05 Events' },
  { id: 'sec-06', label: '06 Gallery' },
  { id: 'sec-07', label: '07 Results' },
  { id: 'sec-08', label: '08 Finale' },
]

export const DevAnimationPlayground: React.FC<DevAnimationPlaygroundProps> = ({
  intensity,
  setIntensity,
  onReplay,
  scrollProgress,
}) => {
  const [open, setOpen] = useState(false)

  if (!import.meta.env.DEV) return null

  const jumpTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
  }

  const scrubTo = (pct: number) => {
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight
    window.scrollTo({ top: (pct / 100) * maxScroll, behavior: 'auto' })
  }

  return (
    <div className="fixed bottom-4 right-4 z-50">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="px-3.5 py-2 rounded-full bg-[#231F20] border border-[#25A6CD]/50 text-white text-xs font-mono font-bold flex items-center gap-1.5 shadow-2xl cursor-pointer"
        >
          <Sliders className="w-3.5 h-3.5 text-[#F4A629]" />
          Anim Playground ({Math.round(scrollProgress)}%)
        </button>
      ) : (
        <div className="w-80 rounded-2xl bg-[#231F20]/95 backdrop-blur-xl border border-white/15 p-4 text-white shadow-2xl space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-mono font-bold text-[#F4A629]">DEV ANIMATION PLAYGROUND</span>
            <button type="button" onClick={() => setOpen(false)} className="p-1 text-slate-400 hover:text-white cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-4 gap-1">
            {SECTIONS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => jumpTo(s.id)}
                className="px-1.5 py-1 rounded bg-white/10 hover:bg-[#33359B] text-[10px] font-semibold cursor-pointer"
              >
                {s.label}
              </button>
            ))}
          </div>

          <div>
            <div className="flex justify-between text-[10px] text-slate-400 mb-1">
              <span>Progress Scrubbing</span>
              <span>{Math.round(scrollProgress)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(scrollProgress)}
              onChange={(e) => scrubTo(Number(e.target.value))}
              className="w-full accent-[#25A6CD]"
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] text-slate-400">Intensity:</span>
            <div className="flex gap-1">
              {[0.5, 1, 1.5].map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setIntensity(v)}
                  className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                    intensity === v ? 'bg-[#E45231] text-white' : 'bg-white/10 text-slate-300'
                  }`}
                >
                  {v}x
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onReplay}
              className="px-2.5 py-1 rounded bg-[#25A6CD] text-[#231F20] text-[10px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" /> Replay
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
