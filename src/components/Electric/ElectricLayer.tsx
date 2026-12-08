import { useEffect, useRef } from 'react'
import { site } from '../../data/portfolio'
import { crackle, ensureSound, zap } from '../../lib/electricSound'
import { createBolt, createSparks, drawBolt, drawSpark, fitCanvas, type Bolt, type Spark } from '../../lib/lightning'
import { unlockSpeech } from '../../lib/voice'
import { flashMood } from '../../lib/narration'

const INTERACTIVE = 'a, button, [role="button"], input, textarea, select, label'
const READABLE = 'p, h1, h2, h3, h4, h5, li, blockquote, dd, dt, figcaption'

export type SpeakRequest = { text: string; label: string; el?: Element }

/** Fire a strike from anywhere in the app: `strike(x, y)` in viewport coordinates. */
export function strike(x: number, y: number) {
  window.dispatchEvent(new CustomEvent('hazem:strike', { detail: { x, y } }))
}

/** Ask the lightning narrator to read something aloud. */
export function speak(request: SpeakRequest) {
  window.dispatchEvent(new CustomEvent<SpeakRequest>('hazem:speak', { detail: request }))
}

function sectionLabel(el: Element) {
  const id = el.closest('section')?.id
  const nav = site.nav.find((item) => item.id === id)
  return nav?.label ?? (el.closest('footer') ? 'Footer' : 'Portfolio')
}

/** Works out what (if anything) a click on `target` should read aloud. */
function readableFor(target: HTMLElement): SpeakRequest | null {
  const card = target.closest<HTMLElement>('[data-speak]')
  if (card?.dataset.speak) {
    return { text: card.dataset.speak, label: card.dataset.speakLabel ?? sectionLabel(card), el: card }
  }
  const block = target.closest<HTMLElement>(READABLE)
  if (!block || !block.closest('main, footer')) return null
  const text = (block.innerText || block.textContent || '').replace(/\s+/g, ' ').trim()
  if (text.length < 2) return null
  return { text, label: sectionLabel(block), el: block }
}

/**
 * Site-wide electricity:
 *  - clicking any text or card calls lightning down onto that spot and the
 *    narrator reads it aloud;
 *  - clicking empty space still calls lightning down;
 *  - clicking a control throws a burst of sparks.
 * The canvas only animates while something is alive, so it costs nothing at rest.
 */
export default function ElectricLayer() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const flashRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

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
      if (!el || typeof el.animate !== 'function') return
      el.animate([{ opacity: strength }, { opacity: 0 }], { duration: 420, easing: 'ease-out' })
    }

    const boltAt = (x: number, y: number, power = 1) => {
      zap(0.6 + power * 0.3)
      if (reduced) return
      const from = { x: x + (Math.random() - 0.5) * 260, y: -20 }
      bolts.push(createBolt(from, { x, y }, { branches: 3 + Math.round(power * 2), width: 1.8 + power, life: 620 }))
      sparks.push(...createSparks(x, y, 16))
      flash(0.08 + power * 0.1)
      wake()
    }

    const sparkAt = (x: number, y: number) => {
      crackle(0.35)
      if (reduced) return
      sparks.push(...createSparks(x, y, 12))
      wake()
    }

    const onClick = (event: MouseEvent) => {
      if (event.button !== 0) return
      const target = event.target as HTMLElement | null
      if (!target || target.closest('[data-no-speak]')) return
      if (window.getSelection()?.toString().trim()) return // the visitor is selecting text

      if (target.closest(INTERACTIVE)) {
        sparkAt(event.clientX, event.clientY)
        return
      }

      const request = readableFor(target)
      if (request) {
        unlockSpeech() // must happen inside the click for iOS/Safari
        speak(request) // the narrator switches sound on first, so the zap below is heard
        boltAt(event.clientX, event.clientY, 1)
        return
      }
      // Empty space: the visitor called lightning down, so let them hear it too.
      ensureSound()
      flashMood('surprised', 800)
      boltAt(event.clientX, event.clientY, 0.7)
    }

    const onStrike = (event: Event) => {
      const { x, y } = (event as CustomEvent<{ x: number; y: number }>).detail
      boltAt(x, y, 0.8)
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
