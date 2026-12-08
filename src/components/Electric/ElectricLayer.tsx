import { useEffect, useRef } from 'react'
import { crackle, zap } from '../../lib/electricSound'
import { createBolt, createSparks, drawBolt, drawSpark, fitCanvas, type Bolt, type Spark } from '../../lib/lightning'

const INTERACTIVE = 'a, button, [role="button"], input, textarea, select, label, [data-cursor]'

/** Fire a strike from anywhere in the app: `strike(x, y)` in viewport coordinates. */
export function strike(x: number, y: number) {
  window.dispatchEvent(new CustomEvent('hazem:strike', { detail: { x, y } }))
}

/**
 * Site-wide electricity: clicking empty space calls lightning down to that
 * point; clicking a control throws a burst of sparks. The canvas only animates
 * while something is alive, so it costs nothing at rest.
 */
export default function ElectricLayer() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const flashRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    let size = fitCanvas(canvas, ctx)
    let bolts: Bolt[] = []
    let sparks: Spark[] = []
    let frame = 0

    const loop = (now: number) => {
      ctx.clearRect(0, 0, size.width, size.height)
      bolts = bolts.filter((b) => drawBolt(ctx, b, now))
      sparks = sparks.filter((s) => drawSpark(ctx, s, now))
      frame = bolts.length || sparks.length ? requestAnimationFrame(loop) : 0
    }
    const wake = () => {
      if (!frame) frame = requestAnimationFrame(loop)
    }

    const flash = (strength: number) => {
      const el = flashRef.current
      if (!el) return
      el.animate([{ opacity: strength }, { opacity: 0 }], { duration: 420, easing: 'ease-out' })
    }

    const boltAt = (x: number, y: number) => {
      const from = { x: x + (Math.random() - 0.5) * 260, y: -20 }
      bolts.push(createBolt(from, { x, y }, { branches: 4, width: 2.4, life: 640 }))
      sparks.push(...createSparks(x, y, 18))
      flash(0.16)
      zap(0.8)
      wake()
    }

    const onClick = (event: MouseEvent) => {
      if (event.button !== 0) return
      const target = event.target as HTMLElement | null
      if (target?.closest(INTERACTIVE)) {
        sparks.push(...createSparks(event.clientX, event.clientY, 12))
        crackle(0.35)
        wake()
        return
      }
      if (window.getSelection()?.toString()) return
      boltAt(event.clientX, event.clientY)
    }

    const onStrike = (event: Event) => {
      const { x, y } = (event as CustomEvent<{ x: number; y: number }>).detail
      boltAt(x, y)
    }

    const onResize = () => {
      size = fitCanvas(canvas, ctx)
    }

    window.addEventListener('click', onClick)
    window.addEventListener('hazem:strike', onStrike)
    window.addEventListener('resize', onResize)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('click', onClick)
      window.removeEventListener('hazem:strike', onStrike)
      window.removeEventListener('resize', onResize)
    }
  }, [])

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[105]">
      <div ref={flashRef} className="absolute inset-0 bg-[#bfe9ff] opacity-0 mix-blend-screen" />
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  )
}
