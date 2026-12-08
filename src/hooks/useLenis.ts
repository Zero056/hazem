import { useEffect } from 'react'
import Lenis from 'lenis'

let instance: Lenis | null = null

/** Pauses/resumes Lenis while an overlay (mobile menu) is open. */
export function setScrollLocked(locked: boolean) {
  if (instance) {
    if (locked) instance.stop()
    else instance.start()
  }
  document.documentElement.classList.toggle('lenis-stopped', locked)
}

/** Smoothly scrolls to a section, preferring the active Lenis instance. */
export function scrollToSection(id: string, offset = -76) {
  const el = document.getElementById(id)
  if (!el) return

  if (instance) {
    instance.scrollTo(el, { offset, duration: 1.35 })
    return
  }

  const top = el.getBoundingClientRect().top + window.scrollY + offset
  window.scrollTo({
    top,
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
  })
}

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)

/**
 * Smoothly scrolls to an absolute Y position and resolves when it arrives
 * (or is interrupted). Duration scales with distance so long and short
 * trips both feel natural.
 */
export function scrollToY(y: number) {
  const distance = Math.abs(y - window.scrollY)
  const duration = Math.min(2.4, Math.max(1, 0.9 + distance / 1800))

  return new Promise<void>((resolve) => {
    if (instance) {
      let settled = false
      const done = () => {
        if (settled) return
        settled = true
        resolve()
      }
      instance.scrollTo(y, { duration, easing: easeInOutCubic, onComplete: done })
      window.setTimeout(done, duration * 1000 + 300)
      return
    }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' })
    window.setTimeout(resolve, reduced ? 50 : duration * 1000)
  })
}

/** Boots Lenis once for the whole document. No-op for reduced motion. */
export function useLenis() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const lenis = new Lenis({
      lerp: 0.09,
      wheelMultiplier: 1,
      touchMultiplier: 1.4,
      smoothWheel: true,
    })
    instance = lenis

    let frame = 0
    const raf = (time: number) => {
      lenis.raf(time)
      frame = requestAnimationFrame(raf)
    }
    frame = requestAnimationFrame(raf)

    return () => {
      cancelAnimationFrame(frame)
      lenis.destroy()
      instance = null
    }
  }, [])
}
