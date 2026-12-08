import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Zap } from 'lucide-react'
import { setSoundEnabled, thunder, zap } from '../../lib/electricSound'
import { unlockSpeech } from '../../lib/voice'
import { startTour } from '../Voice/LightningNarrator'
import { createBolt, drawBolt, fitCanvas, type Bolt } from '../../lib/lightning'

const EASE = [0.22, 1, 0.36, 1] as const

/**
 * Intro: the page "charges" from 0 to 100 kV while small arcs crackle across
 * the screen, then a full lightning strike hits the name and the curtain lifts.
 */
export default function Loader({ onComplete }: { onComplete: () => void }) {
  const [progress, setProgress] = useState(0)
  const [leaving, setLeaving] = useState(false)
  const [struck, setStruck] = useState(false)
  const [charged, setCharged] = useState(false)
  const withVoice = useRef(false)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const nameRef = useRef<HTMLHeadingElement | null>(null)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onComplete()
      return
    }

    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    let size = canvas && ctx ? fitCanvas(canvas, ctx) : { width: 0, height: 0 }
    let bolts: Bolt[] = []
    let nextArc = 0
    let didStrike = false

    const duration = 1900
    const start = performance.now()
    let frame = 0
    let timer = 0

    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration)
      setProgress(Math.round(p * 100))

      if (ctx) {
        ctx.clearRect(0, 0, size.width, size.height)

        // Charging: small arcs get more frequent as voltage rises.
        if (p < 1 && now > nextArc) {
          nextArc = now + 420 - p * 330
          const x = Math.random() * size.width
          const y = Math.random() * size.height
          const angle = Math.random() * Math.PI * 2
          const len = 40 + p * 120
          bolts.push(
            createBolt({ x, y }, { x: x + Math.cos(angle) * len, y: y + Math.sin(angle) * len }, {
              branches: 1,
              width: 0.8 + p,
              life: 220,
              intensity: 0.4 + p * 0.5,
            }),
          )
        }

        // Full charge: the strike.
        if (p >= 1 && !didStrike) {
          didStrike = true
          const rect = nameRef.current?.getBoundingClientRect()
          const target = rect
            ? { x: rect.left + rect.width * 0.5, y: rect.top + rect.height * 0.35 }
            : { x: size.width / 2, y: size.height / 2 }
          bolts.push(
            createBolt({ x: target.x + (Math.random() - 0.5) * 200, y: -20 }, target, {
              branches: 6,
              width: 3.4,
              life: 900,
              chaos: 0.28,
            }),
          )
          setStruck(true)
        }

        bolts = bolts.filter((bolt) => drawBolt(ctx, bolt, now))
      }

      if (p < 1 || bolts.length) {
        frame = requestAnimationFrame(tick)
      }
      if (p >= 1 && !timer) {
        timer = window.setTimeout(() => setCharged(true), 500)
      }
    }

    const onResize = () => {
      if (canvas && ctx) size = fitCanvas(canvas, ctx)
    }

    frame = requestAnimationFrame(tick)
    window.addEventListener('resize', onResize)
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(timer)
      window.removeEventListener('resize', onResize)
    }
  }, [onComplete])

  // Runs inside the click, which is what lets browsers (incl. iOS) play sound and speech.
  const powerOn = () => {
    unlockSpeech()
    setSoundEnabled(true)
    zap(1)
    thunder(0.7)
    withVoice.current = true
    setLeaving(true)
  }

  return (
    <motion.div
      data-no-speak
      className="fixed inset-0 z-[120] flex flex-col overflow-hidden bg-ink"
      initial={{ y: 0 }}
      animate={leaving ? { y: '-100%' } : { y: 0 }}
      transition={{ duration: 0.95, ease: EASE }}
      onAnimationComplete={() => {
        if (!leaving) return
        onComplete()
        if (withVoice.current) window.setTimeout(startTour, 250)
      }}
      aria-label="Intro"
    >
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(720px 420px at 50% 42%, rgba(59,201,255,0.16), transparent 62%), radial-gradient(520px 320px at 78% 72%, rgba(124,92,255,0.12), transparent 65%)',
        }}
      />
      <div className="pointer-events-none absolute inset-0 grid-bg opacity-[0.18] edge-fade-b" />
      <canvas ref={canvasRef} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />
      <motion.div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[#d8f4ff] mix-blend-screen"
        initial={{ opacity: 0 }}
        animate={struck ? { opacity: [0, 0.55, 0.1, 0.35, 0] } : { opacity: 0 }}
        transition={{ duration: 0.6, times: [0, 0.08, 0.2, 0.3, 1] }}
      />

      <div className="relative flex flex-1 flex-col items-center justify-center px-6">
        <motion.p
          className="eyebrow flex items-center gap-2"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.1, duration: 0.7 }}
        >
          <Zap size={12} className="electric-flicker fill-accent/40 text-accent" />
          Charging — 2026
        </motion.p>

        <div className="mt-5 overflow-hidden">
          <motion.h1
            ref={nameRef}
            className={`display-1 text-center text-paper ${struck ? 'text-electric' : ''}`}
            initial={{ y: '110%' }}
            animate={{ y: 0 }}
            transition={{ duration: 1, ease: EASE, delay: 0.15 }}
          >
            Hazem Sharaf
          </motion.h1>
        </div>

        <motion.p
          className="mono mt-6 text-[11px] uppercase tracking-[0.32em] text-muted"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.55, duration: 0.8 }}
        >
          Frappe · ERPNext · Python
        </motion.p>

        <motion.div
          className="mt-10 flex flex-col items-center gap-3"
          initial={{ opacity: 0, y: 14 }}
          animate={charged ? { opacity: 1, y: 0 } : { opacity: 0, y: 14 }}
          transition={{ duration: 0.6, ease: EASE }}
          style={{ pointerEvents: charged ? 'auto' : 'none' }}
        >
          <button
            type="button"
            onClick={powerOn}
            className="btn btn-primary group text-[15px]"
            tabIndex={charged ? 0 : -1}
          >
            <Zap size={16} className="fill-current transition-transform duration-300 group-hover:scale-125" />
            Power on — hear my story
          </button>
          <p className="mono text-[10px] uppercase tracking-[0.2em] text-muted/70">
            Best with sound · the lightning will introduce me
          </p>
        </motion.div>
      </div>

      <div className="relative h-px w-full bg-white/[0.07]">
        <motion.div
          className="absolute inset-y-0 left-0 bg-gradient-to-r from-accent via-gold to-accent"
          style={{ width: `${progress}%` }}
          transition={{ ease: 'linear', duration: 0.1 }}
        />
        <motion.div
          className="absolute -top-[3px] h-[7px] w-[7px] rounded-full bg-gold shadow-[0_0_20px_4px_rgba(59,201,255,0.55)]"
          style={{ left: `${progress}%` }}
        />
      </div>

      <div className="relative flex items-center justify-between px-6 py-6 sm:px-10">
        <span className="mono text-[11px] tracking-[0.2em] text-muted">
          {String(progress).padStart(3, '0')} kV
        </span>
        <button
          type="button"
          onClick={() => setLeaving(true)}
          className="mono rounded-full border border-white/10 px-4 py-2 text-[11px] uppercase tracking-[0.16em] text-muted transition hover:border-accent/40 hover:text-paper"
        >
          {charged ? 'Enter quietly' : 'Skip intro'}
        </button>
      </div>
    </motion.div>
  )
}
