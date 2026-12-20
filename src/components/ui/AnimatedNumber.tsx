import React, { useEffect, useState } from 'react'
import { animate, useReducedMotion } from 'motion/react'

interface AnimatedNumberProps {
  value: number
  prefix?: string
  suffix?: string
  duration?: number
  className?: string
}

export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  prefix = '',
  suffix = '',
  duration = 0.7,
  className,
}) => {
  const prefersReduced = useReducedMotion()
  const [display, setDisplay] = useState(prefersReduced ? value : 0)

  useEffect(() => {
    if (prefersReduced) {
      setDisplay(value)
      return
    }
    const controls = animate(display, value, {
      duration,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => setDisplay(Math.round(latest)),
    })
    return () => controls.stop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, duration, prefersReduced])

  return (
    <span className={className ? `tabular-nums ${className}` : 'tabular-nums'}>
      {prefix}
      {display.toLocaleString()}
      {suffix}
    </span>
  )
}
