import React, { useEffect, useRef } from 'react'
import { motion } from 'motion/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import { ArrowUpRight } from 'lucide-react'
import { motionConfig, prefersReducedMotion } from '@/animations/motionConfig'
import { cn } from '@/utils/cn'

gsap.registerPlugin(ScrollTrigger)

export const ScrollReveal: React.FC<{
  children: React.ReactNode
  className?: string
  delay?: number
  y?: number
}> = ({ children, className, delay = 0, y = 28 }) => {
  if (prefersReducedMotion()) {
    return <div className={className}>{children}</div>
  }
  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={motionConfig.viewportOnce}
      transition={{ duration: 0.7, delay, ease: motionConfig.easings.editorial }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

export const ParallaxLayer: React.FC<{
  children: React.ReactNode
  speed?: number
  className?: string
}> = ({ children, speed = 40, className }) => {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (prefersReducedMotion() || !ref.current) return
    const ctx = gsap.context(() => {
      gsap.to(ref.current, {
        y: -speed,
        ease: 'none',
        scrollTrigger: {
          trigger: ref.current,
          start: 'top bottom',
          end: 'bottom top',
          scrub: true,
        },
      })
    }, ref)
    return () => ctx.revert()
  }, [speed])

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  )
}

export const Marquee: React.FC<{
  items: string[]
  className?: string
  separator?: string
}> = ({ items, className, separator = '✦' }) => {
  const content = items.join(`  ${separator}  `) + `  ${separator}  `
  return (
    <div className={cn('overflow-hidden whitespace-nowrap select-none', className)}>
      <div className="tf-marquee-track">
        <span className="inline-block pr-6">{content}</span>
        <span className="inline-block pr-6" aria-hidden="true">
          {content}
        </span>
      </div>
    </div>
  )
}

export const MagneticButton: React.FC<{
  children: React.ReactNode
  onClick?: () => void
  className?: string
  showArrow?: boolean
  type?: 'button' | 'submit'
}> = ({ children, onClick, className, showArrow = true, type = 'button' }) => {
  const btnRef = useRef<HTMLButtonElement>(null)

  const handleMouseMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (prefersReducedMotion() || !btnRef.current) return
    if (window.innerWidth < 1024) return
    const rect = btnRef.current.getBoundingClientRect()
    const x = (e.clientX - rect.left - rect.width / 2) * 0.16
    const y = (e.clientY - rect.top - rect.height / 2) * 0.16
    btnRef.current.style.transform = `translate3d(${x}px, ${y}px, 0)`
  }

  const handleMouseLeave = () => {
    if (!btnRef.current) return
    btnRef.current.style.transform = 'translate3d(0, 0, 0)'
  }

  return (
    <button
      ref={btnRef}
      type={type}
      onClick={onClick}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={cn(
        'group inline-flex items-center gap-2.5 rounded-full px-6 py-3.5 text-sm font-medium transition-all duration-300 cursor-pointer',
        className
      )}
    >
      <span>{children}</span>
      {showArrow && (
        <ArrowUpRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
      )}
    </button>
  )
}

export const LenisProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  useEffect(() => {
    if (prefersReducedMotion()) return
    const lenis = new Lenis({
      duration: 1.05,
      smoothWheel: true,
    })
    let rafId = 0
    const raf = (time: number) => {
      lenis.raf(time)
      rafId = requestAnimationFrame(raf)
    }
    rafId = requestAnimationFrame(raf)
    return () => {
      cancelAnimationFrame(rafId)
      lenis.destroy()
    }
  }, [])

  return <>{children}</>
}

export const ScrollProgressBar: React.FC = () => {
  const barRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onScroll = () => {
      if (!barRef.current) return
      const docHeight = document.documentElement.scrollHeight - window.innerHeight
      const progress = docHeight > 0 ? window.scrollY / docHeight : 0
      barRef.current.style.transform = `scaleX(${progress})`
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <div className="fixed top-0 left-0 right-0 z-50 h-[3px] bg-transparent pointer-events-none">
      <div
        ref={barRef}
        className="h-full w-full origin-left bg-gradient-to-r from-[#D9FF3F] via-[#FF4D2E] to-[#2E4DFF]"
        style={{ transform: 'scaleX(0)' }}
      />
    </div>
  )
}
