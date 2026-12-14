import React, { useEffect, useRef } from 'react'
import { motion } from 'motion/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { motionConfig, prefersReducedMotion } from '@/animations/motionConfig'
import { cn } from '@/utils/cn'

gsap.registerPlugin(ScrollTrigger)

export type TextRevealVariant =
  | 'char'
  | 'word'
  | 'line'
  | 'blur'
  | 'slide'
  | 'outline-fill'
  | 'scroll-fill'

interface TextRevealProps {
  text: string
  variant?: TextRevealVariant
  className?: string
  as?: 'h1' | 'h2' | 'h3' | 'h4' | 'p' | 'span' | 'div'
  delay?: number
}

export const TextReveal: React.FC<TextRevealProps> = ({
  text,
  variant = 'word',
  className,
  as: Tag = 'h2',
  delay = 0,
}) => {
  const scrollFillRef = useRef<HTMLDivElement>(null)
  const reduced = prefersReducedMotion()

  useEffect(() => {
    if (variant !== 'scroll-fill' || reduced || !scrollFillRef.current) return
    const ctx = gsap.context(() => {
      gsap.fromTo(
        scrollFillRef.current,
        { backgroundPositionX: '100%' },
        {
          backgroundPositionX: '0%',
          ease: 'none',
          scrollTrigger: {
            trigger: scrollFillRef.current,
            start: 'top 85%',
            end: 'top 35%',
            scrub: 0.6,
          },
        }
      )
    }, scrollFillRef)
    return () => ctx.revert()
  }, [variant, reduced])

  if (reduced) {
    return <Tag className={className}>{text}</Tag>
  }

  if (variant === 'scroll-fill') {
    return (
      <div
        ref={scrollFillRef}
        className={cn(
          'bg-[length:200%_100%] bg-clip-text text-transparent bg-gradient-to-r from-[#F5F2EA] via-[#D9FF3F] to-[#F5F2EA]/25',
          className
        )}
      >
        {text}
      </div>
    )
  }

  if (variant === 'outline-fill') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={motionConfig.viewportOnce}
        transition={{ duration: 0.7, delay, ease: motionConfig.easings.editorial }}
      >
        <Tag className={cn('tf-outline-text cursor-default', className)}>{text}</Tag>
      </motion.div>
    )
  }

  if (variant === 'blur') {
    return (
      <motion.div
        initial={{ opacity: 0, filter: 'blur(14px)', y: 18 }}
        whileInView={{ opacity: 1, filter: 'blur(0px)', y: 0 }}
        viewport={motionConfig.viewportOnce}
        transition={{ duration: 0.85, delay, ease: motionConfig.easings.editorial }}
      >
        <Tag className={className}>{text}</Tag>
      </motion.div>
    )
  }

  if (variant === 'slide' || variant === 'line') {
    return (
      <div className="overflow-hidden">
        <motion.div
          initial={{ y: '100%', opacity: 0 }}
          whileInView={{ y: '0%', opacity: 1 }}
          viewport={motionConfig.viewportOnce}
          transition={{ duration: 0.75, delay, ease: motionConfig.easings.editorial }}
        >
          <Tag className={className}>{text}</Tag>
        </motion.div>
      </div>
    )
  }

  if (variant === 'char') {
    const chars = Array.from(text)
    return (
      <Tag className={cn('inline-flex flex-wrap', className)} aria-label={text}>
        {chars.map((char, idx) => (
          <motion.span
            key={`${char}-${idx}`}
            initial={{ opacity: 0, y: 28, filter: 'blur(6px)' }}
            whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            viewport={motionConfig.viewportOnce}
            transition={{
              duration: 0.55,
              delay: delay + idx * 0.024,
              ease: motionConfig.easings.editorial,
            }}
            className="inline-block"
          >
            {char === ' ' ? '\u00A0' : char}
          </motion.span>
        ))}
      </Tag>
    )
  }

  // Default: word-by-word staggered reveal
  const words = text.split(' ')
  return (
    <Tag className={cn('flex flex-wrap gap-x-[0.28em] gap-y-1', className)} aria-label={text}>
      {words.map((word, idx) => (
        <span key={`${word}-${idx}`} className="overflow-hidden inline-block">
          <motion.span
            className="inline-block"
            initial={{ y: '105%', opacity: 0 }}
            whileInView={{ y: '0%', opacity: 1 }}
            viewport={motionConfig.viewportOnce}
            transition={{
              duration: 0.65,
              delay: delay + idx * motionConfig.stagger.fast,
              ease: motionConfig.easings.editorial,
            }}
          >
            {word}
          </motion.span>
        </span>
      ))}
    </Tag>
  )
}
