import { useEffect, useRef, type MutableRefObject, type RefObject } from 'react'
import { createPainter, loadPortrait, type PortraitPainter } from '../../lib/portrait'

/**
 * Hazem's portrait made of lightning. It gathers out of a cloud of loose
 * strands and turns toward the pointer. Strands under the pointer fly apart as
 * loose lightning, a click blows them outward, and `surge` lights it all up.
 * The canvas fills its parent; `anchor` marks where in it the face belongs.
 * It waits for `ready`, and rests while it is off screen.
 */
export default function LightningPortrait({
  anchor,
  surge,
  ready = true,
}: {
  anchor: RefObject<HTMLDivElement>
  surge?: MutableRefObject<number>
  ready?: boolean
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !ready) return
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const abort = new AbortController()
    let painter: PortraitPainter | null = null
    let frame = 0
    let onScreen = true
    let born = 0
    let before = 0
    let place: { x: number; y: number; r: number } | null = null
    let turnX = 0
    let turnY = 0
    let hover = 0
    const pointer = { x: -9999, y: -9999, seen: false }
    const strike = { x: 0, y: 0, at: -1e9 }

    const loop = (now: number) => {
      frame = 0
      if (!onScreen) return
      if (!still) frame = requestAnimationFrame(loop)
      const box = anchor.current?.getBoundingClientRect()
      if (!painter || !box || !box.width) return
      const field = canvas.getBoundingClientRect()
      if (!born) born = before = now
      const dt = Math.min((now - before) / 1000, 0.1)
      before = now
      const time = still ? 60 : (now - born) / 1000

      // Glide when the layout changes instead of jumping.
      const goal = { x: box.left - field.left + box.width / 2, y: box.top - field.top + box.height / 2, r: Math.min(box.width, box.height) / 2 }
      const glide = place && !still ? 1 - Math.exp(-dt * 9) : 1
      place ??= goal
      place = {
        x: place.x + (goal.x - place.x) * glide,
        y: place.y + (goal.y - place.y) * glide,
        r: place.r + (goal.r - place.r) * glide,
      }

      const px = pointer.x - field.left
      const py = pointer.y - field.top
      const idleX = Math.sin(time * 0.55) * 0.28
      const idleY = Math.sin(time * 0.4 + 1) * 0.2
      const aimX = pointer.seen ? Math.max(-1, Math.min(1, (px - place.x) / (window.innerWidth * 0.6))) : idleX
      const aimY = pointer.seen ? Math.max(-1, Math.min(1, (py - place.y) / (window.innerHeight * 0.6))) : idleY
      const ease = 1 - Math.exp(-dt * 4)
      turnX += ((still ? 0 : aimX) - turnX) * ease
      turnY += ((still ? 0 : aimY) - turnY) * ease
      hover += ((pointer.seen && !still ? 1 : 0) - hover) * (1 - Math.exp(-dt * 6))
      if (surge) surge.current *= Math.exp(-dt * 3.2)

      painter.draw({
        width: canvas.clientWidth,
        height: canvas.clientHeight,
        x: place.x,
        y: place.y,
        radius: place.r,
        time,
        turnX,
        turnY,
        pointerX: px,
        pointerY: py,
        hover,
        strikeX: strike.x - field.left,
        strikeY: strike.y - field.top,
        strikeAge: Math.min((now - strike.at) / 1000, 60),
        surge: still || !surge ? 0 : surge.current,
      })
    }

    const wake = () => {
      if (!frame) frame = requestAnimationFrame(loop)
    }
    const watch = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting
      if (onScreen) wake()
    })
    watch.observe(canvas)
    const onMove = (event: PointerEvent) => {
      pointer.x = event.clientX
      pointer.y = event.clientY
      pointer.seen = true
    }
    // After a finger lifts, go back to looking around on its own.
    const onUp = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') pointer.seen = false
    }
    const onLeave = () => {
      pointer.seen = false
    }
    const onClick = (event: MouseEvent) => {
      if (still || (event.target as Element | null)?.closest('a, button')) return
      strike.x = event.clientX
      strike.y = event.clientY
      strike.at = performance.now()
    }
    const resize = new ResizeObserver(wake)
    if (anchor.current) resize.observe(anchor.current)
    window.addEventListener('resize', wake)
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    window.addEventListener('click', onClick)
    document.documentElement.addEventListener('pointerleave', onLeave)

    loadPortrait(`${import.meta.env.BASE_URL}portrait.bin`, abort.signal)
      .then((portrait) => {
        if (abort.signal.aborted) return
        painter = createPainter(canvas, portrait)
        wake()
      })
      .catch((error: unknown) => {
        // The page works without the portrait, so a failed download is not fatal.
        if (!abort.signal.aborted) console.warn(error)
      })

    return () => {
      abort.abort()
      cancelAnimationFrame(frame)
      painter?.dispose()
      resize.disconnect()
      watch.disconnect()
      window.removeEventListener('resize', wake)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      window.removeEventListener('click', onClick)
      document.documentElement.removeEventListener('pointerleave', onLeave)
    }
  }, [anchor, surge, ready])

  return <canvas ref={canvasRef} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />
}
