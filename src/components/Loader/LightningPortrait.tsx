import { useEffect, useRef, type MutableRefObject, type RefObject } from 'react'
import { createPainter, loadPortrait, type PortraitPainter } from '../../lib/portrait'

/**
 * Hazem's portrait made of lightning. It gathers out of a cloud of loose
 * strands, turns toward the pointer, and lights up when `surge` is set.
 * The canvas covers the whole gate; `anchor` marks where the face belongs.
 */
export default function LightningPortrait({
  anchor,
  surge,
}: {
  anchor: RefObject<HTMLDivElement>
  surge: MutableRefObject<number>
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const abort = new AbortController()
    let painter: PortraitPainter | null = null
    let frame = 0
    let born = 0
    let before = 0
    let place: { x: number; y: number; r: number } | null = null
    let turnX = 0
    let turnY = 0
    const pointer = { x: -9999, y: -9999, seen: false }

    const loop = (now: number) => {
      frame = requestAnimationFrame(loop)
      const box = anchor.current?.getBoundingClientRect()
      if (!painter || !box) return
      if (!born) born = before = now
      const dt = Math.min((now - before) / 1000, 0.1)
      before = now
      const time = still ? 60 : (now - born) / 1000

      // Glide when the layout changes instead of jumping.
      const goal = { x: box.left + box.width / 2, y: box.top + box.height / 2, r: Math.min(box.width, box.height) / 2 }
      const glide = place && !still ? 1 - Math.exp(-dt * 9) : 1
      place ??= goal
      place = {
        x: place.x + (goal.x - place.x) * glide,
        y: place.y + (goal.y - place.y) * glide,
        r: place.r + (goal.r - place.r) * glide,
      }

      const idleX = Math.sin(time * 0.55) * 0.42
      const idleY = Math.sin(time * 0.4 + 1) * 0.2
      const aimX = pointer.seen ? Math.max(-1, Math.min(1, (pointer.x - place.x) / (window.innerWidth * 0.6))) : idleX
      const aimY = pointer.seen ? Math.max(-1, Math.min(1, (pointer.y - place.y) / (window.innerHeight * 0.6))) : idleY
      const ease = 1 - Math.exp(-dt * 4)
      turnX += ((still ? 0 : aimX) - turnX) * ease
      turnY += ((still ? 0 : aimY) - turnY) * ease
      surge.current *= Math.exp(-dt * 3.2)

      painter.draw({
        width: canvas.clientWidth,
        height: canvas.clientHeight,
        x: place.x,
        y: place.y,
        radius: place.r,
        time,
        turnX,
        turnY,
        pointerX: still ? -9999 : pointer.x,
        pointerY: still ? -9999 : pointer.y,
        surge: still ? 0 : surge.current,
      })
      if (still) cancelAnimationFrame(frame)
    }

    const restart = () => {
      if (!still) return
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(loop)
    }
    const onMove = (event: PointerEvent) => {
      pointer.x = event.clientX
      pointer.y = event.clientY
      pointer.seen = true
    }
    // After a finger lifts, go back to looking around on its own.
    const onUp = (event: PointerEvent) => {
      if (event.pointerType === 'mouse') return
      pointer.seen = false
      pointer.x = pointer.y = -9999
    }
    const resize = new ResizeObserver(restart)
    if (anchor.current) resize.observe(anchor.current)
    window.addEventListener('resize', restart)
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)

    loadPortrait(`${import.meta.env.BASE_URL}portrait.bin`, abort.signal)
      .then((portrait) => {
        if (abort.signal.aborted) return
        painter = createPainter(canvas, portrait)
        frame = requestAnimationFrame(loop)
      })
      .catch((error: unknown) => {
        // The gate works without the portrait, so a failed download is not fatal.
        if (!abort.signal.aborted) console.warn(error)
      })

    return () => {
      abort.abort()
      cancelAnimationFrame(frame)
      painter?.dispose()
      resize.disconnect()
      window.removeEventListener('resize', restart)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
  }, [anchor, surge])

  return <canvas ref={canvasRef} aria-hidden className="pointer-events-none fixed inset-0 h-full w-full" />
}
