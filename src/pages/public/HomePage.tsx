import React, { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import gsap from 'gsap'
import { isLocalHostEnvironment } from '@/utils/hostGuard'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { Section01Hero } from '@/components/home/Section01Hero'
import { Section02UnlimitedData } from '@/components/home/Section02UnlimitedData'
import { Section03Knowledge } from '@/components/home/Section03Knowledge'
import { Section04OneGSupport } from '@/components/home/Section04OneGSupport'
import { Section05EventsHorizontal } from '@/components/home/Section05EventsHorizontal'
import { Section06GalleryMasonry } from '@/components/home/Section06GalleryMasonry'
import { Section07ResultsLive } from '@/components/home/Section07ResultsLive'
import { Section08GrandFinale } from '@/components/home/Section08GrandFinale'
import { DevAnimationPlayground } from '@/components/home/DevAnimationPlayground'

gsap.registerPlugin(ScrollTrigger)

export const HomePage: React.FC = () => {
  if (!isLocalHostEnvironment()) {
    return <Navigate to="/login" replace />
  }
  const [intensity, setIntensity] = useState(1)
  const [replayKey, setReplayKey] = useState(0)
  const [scrollProgress, setScrollProgress] = useState(0)
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : false
  )

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => setReducedMotion(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight
      setScrollProgress(max > 0 ? Math.min(100, Math.max(0, (window.scrollY / max) * 100)) : 0)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const handleReplay = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
    setReplayKey((k) => k + 1)
    setTimeout(() => ScrollTrigger.refresh(), 350)
  }

  return (
    <div key={replayKey} className="bg-[#231F20] text-white overflow-x-clip">
      <Section01Hero intensity={intensity} reducedMotion={reducedMotion} />
      <Section02UnlimitedData intensity={intensity} reducedMotion={reducedMotion} />
      <Section03Knowledge intensity={intensity} reducedMotion={reducedMotion} />
      <Section04OneGSupport intensity={intensity} reducedMotion={reducedMotion} />
      <Section05EventsHorizontal intensity={intensity} reducedMotion={reducedMotion} />
      <Section06GalleryMasonry intensity={intensity} reducedMotion={reducedMotion} />
      <Section07ResultsLive intensity={intensity} reducedMotion={reducedMotion} />
      <Section08GrandFinale intensity={intensity} reducedMotion={reducedMotion} />
      <DevAnimationPlayground
        intensity={intensity}
        setIntensity={setIntensity}
        onReplay={handleReplay}
        scrollProgress={scrollProgress}
      />
    </div>
  )
}
