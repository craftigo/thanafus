import React, { useLayoutEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { Globe, Mail, MapPin, Phone } from 'lucide-react'

gsap.registerPlugin(ScrollTrigger)

interface Props {
  intensity: number
  reducedMotion: boolean
}

export const Section08GrandFinale: React.FC<Props> = ({ intensity, reducedMotion }) => {
  const sectionRef = useRef<HTMLElement>(null)
  const bigTextRef = useRef<HTMLHeadingElement>(null)

  useLayoutEffect(() => {
    if (reducedMotion || !sectionRef.current) return
    const ctx = gsap.context(() => {
      gsap.fromTo(
        sectionRef.current,
        { backgroundColor: '#33359B' },
        {
          backgroundColor: '#231F20',
          ease: 'none',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 80%',
            end: 'center center',
            scrub: true,
          },
        }
      )
      gsap.fromTo(
        bigTextRef.current,
        { scale: 0.85, opacity: 0.35 },
        {
          scale: 1 + 0.04 * intensity,
          opacity: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 75%',
            end: 'center center',
            scrub: true,
          },
        }
      )
    }, sectionRef)

    return () => ctx.revert()
  }, [intensity, reducedMotion])

  return (
    <section
      id="sec-08"
      ref={sectionRef}
      className="relative min-h-[85vh] flex flex-col justify-between text-white px-4 sm:px-8 pt-24 pb-12 overflow-hidden"
    >
      <div className="max-w-[1280px] w-full mx-auto text-center space-y-8 my-auto">
        <span className="text-xs font-mono font-bold uppercase tracking-[0.28em] text-[#F4A629]">
          08 — Grand Finale • Jamia Darussalam Al Islamiyya, Nandi
        </span>

        <h2
          ref={bigTextRef}
          className="font-heading text-4xl sm:text-7xl md:text-8xl font-black tracking-tight leading-none"
        >
          TANAFUS <span className="text-[#E45231]">7.0</span>
          <span className="block text-xl sm:text-3xl font-bold text-[#25A6CD] mt-4">
            Unlimited Data : 1G Support
          </span>
        </h2>

        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link to="/leader" className="px-6 py-3 rounded-full bg-[#F4A629] text-[#231F20] text-xs font-black">
            College Leader Portal
          </Link>
          <Link to="/judge" className="px-6 py-3 rounded-full bg-[#25A6CD] text-[#231F20] text-xs font-black">
            Judge Command Center
          </Link>
          <Link to="/admin" className="px-6 py-3 rounded-full bg-white/10 border border-white/20 text-white text-xs font-bold">
            Admin Dashboard
          </Link>
        </div>
      </div>

      {/* Artistic Footer */}
      <footer className="max-w-[1280px] w-full mx-auto pt-10 mt-12 border-t border-white/15 grid grid-cols-1 sm:grid-cols-3 gap-6 text-xs text-slate-300">
        <div className="space-y-1.5">
          <div className="font-extrabold text-white">Co-ordination of Darussalam Islamic Colleges (CDIC)</div>
          <p className="flex items-center gap-1.5 text-slate-400">
            <MapPin className="w-3.5 h-3.5 text-[#E45231]" /> H.O: Jamia Darussalam Al Islamiyya, Nandi, Calicut
          </p>
        </div>
        <div className="space-y-1.5">
          <div className="font-extrabold text-white">Official Contact</div>
          <p className="flex items-center gap-1.5 text-slate-400">
            <Phone className="w-3.5 h-3.5 text-[#25A6CD]" /> 0496 2690391 / 2690491
          </p>
          <p className="flex items-center gap-1.5 text-slate-400">
            <Mail className="w-3.5 h-3.5 text-[#F4A629]" /> dsanandi@gmail.com
          </p>
        </div>
        <div className="space-y-1.5 sm:text-right">
          <div className="font-extrabold text-white">Web &amp; Portals</div>
          <a
            href="https://www.jamiadarussalam.org"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-[#25A6CD] hover:underline"
          >
            <Globe className="w-3.5 h-3.5" /> www.jamiadarussalam.org
          </a>
        </div>
      </footer>
    </section>
  )
}
