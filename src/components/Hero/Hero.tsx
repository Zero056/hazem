import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowDown, ArrowUpRight, Zap } from 'lucide-react'
import { site, ui } from '../../data/portfolio'
import { scrollToSection } from '../../hooks/useLenis'
import Magnetic from '../animations/Magnetic'
import LightningPortrait from '../Portrait/LightningPortrait'
import { createBolt, drawBolt, fitCanvas, type Bolt } from '../../lib/lightning'

const EASE = [0.22, 1, 0.36, 1] as const

/* ------------------------------------------------------------------ */
/* Storm field — charged nodes that arc to each other and the pointer  */
/* ------------------------------------------------------------------ */

function StormField() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const coarse = window.matchMedia('(pointer: coarse)').matches
    const count = coarse ? 18 : 42
    const linkDistance = 140
    const pointerReach = 190

    let size = { width: 0, height: 0 }
    let frame = 0
    let visible = true
    let nextArc = performance.now() + 600
    let lastPointerArc = 0
    let bolts: Bolt[] = []
    const pointer = { x: -9999, y: -9999 }

    const nodes = Array.from({ length: count }, () => ({
      x: Math.random(),
      y: Math.random(),
      vx: (Math.random() - 0.5) * 0.00018,
      vy: (Math.random() - 0.5) * 0.00018,
      r: 0.8 + Math.random() * 1.2,
      charge: Math.random(),
    }))

    const resize = () => {
      size = fitCanvas(canvas, ctx)
    }

    const draw = (now: number) => {
      const { width, height } = size
      ctx.clearRect(0, 0, width, height)

      for (let i = 0; i < nodes.length; i += 1) {
        const p = nodes[i]
        if (!reduced) {
          p.x += p.vx
          p.y += p.vy
          if (p.x < 0 || p.x > 1) p.vx *= -1
          if (p.y < 0 || p.y > 1) p.vy *= -1
          p.charge = Math.min(1, p.charge + 0.002)
        }
        const px = p.x * width
        const py = p.y * height

        ctx.beginPath()
        ctx.fillStyle = `rgba(184,243,255,${0.3 + p.charge * 0.5})`
        ctx.arc(px, py, p.r + p.charge * 0.8, 0, Math.PI * 2)
        ctx.fill()

        for (let j = i + 1; j < nodes.length; j += 1) {
          const q = nodes[j]
          const distance = Math.hypot(px - q.x * width, py - q.y * height)
          if (distance < linkDistance) {
            ctx.beginPath()
            ctx.strokeStyle = `rgba(59,201,255,${0.1 * (1 - distance / linkDistance)})`
            ctx.lineWidth = 0.7
            ctx.moveTo(px, py)
            ctx.lineTo(q.x * width, q.y * height)
            ctx.stroke()
          }
        }

        // A fully charged node near the pointer discharges into it.
        if (!coarse && !reduced && p.charge > 0.85 && now - lastPointerArc > 140) {
          const distance = Math.hypot(px - pointer.x, py - pointer.y)
          if (distance < pointerReach) {
            bolts.push(
              createBolt(
                { x: px, y: py },
                { x: pointer.x, y: pointer.y },
                { branches: 1, width: 1, life: 260, chaos: 0.4, intensity: 0.8 },
              ),
            )
            p.charge = 0
            lastPointerArc = now
          }
        }
      }

      // Ambient arcs: a node occasionally discharges into its nearest neighbour.
      if (!reduced && now > nextArc) {
        nextArc = now + 700 + Math.random() * 1800
        const a = nodes[Math.floor(Math.random() * nodes.length)]
        let b: (typeof nodes)[number] | null = null
        let best = Infinity
        for (const n of nodes) {
          if (n === a) continue
          const d = Math.hypot(n.x - a.x, n.y - a.y)
          if (d < best) {
            best = d
            b = n
          }
        }
        if (b) {
          bolts.push(
            createBolt(
              { x: a.x * width, y: a.y * height },
              { x: b.x * width, y: b.y * height },
              { branches: 1, width: 1.1, life: 380, intensity: 0.75 },
            ),
          )
          a.charge = 0
          b.charge = 0
        }
      }

      bolts = bolts.filter((bolt) => drawBolt(ctx, bolt, now))

      if (!reduced && visible) frame = requestAnimationFrame(draw)
    }

    const onPointer = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect()
      pointer.x = event.clientX - rect.left
      pointer.y = event.clientY - rect.top
    }
    const onLeave = () => {
      pointer.x = -9999
      pointer.y = -9999
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        const next = entry.isIntersecting
        if (next && !visible && !reduced) {
          visible = true
          frame = requestAnimationFrame(draw)
        }
        visible = next
      },
      { threshold: 0 },
    )

    resize()
    draw(performance.now())
    observer.observe(canvas)
    window.addEventListener('resize', resize)
    window.addEventListener('pointermove', onPointer, { passive: true })
    window.addEventListener('pointerleave', onLeave)

    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onPointer)
      window.removeEventListener('pointerleave', onLeave)
    }
  }, [])

  return <canvas ref={canvasRef} aria-hidden className="absolute inset-0 h-full w-full opacity-80" />
}

/* ------------------------------------------------------------------ */
/* Hero                                                                */
/* ------------------------------------------------------------------ */

export default function Hero({ ready }: { ready: boolean }) {
  const [roleIndex, setRoleIndex] = useState(0)
  const faceRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const id = window.setInterval(() => {
      setRoleIndex((current) => (current + 1) % site.heroRoles.length)
    }, 3400)
    return () => window.clearInterval(id)
  }, [])

  return (
    <section
      id="home"
      className="relative flex min-h-[100svh] items-center overflow-hidden pb-14 pt-24 sm:pt-28 lg:pb-16"
      aria-labelledby="hero-title"
    >
      <div className="pointer-events-none absolute inset-0">
        <StormField />
        <div className="absolute inset-0 grid-bg opacity-[0.35] edge-fade-b" />
        <div
          className="absolute -top-40 left-1/2 h-[560px] w-[900px] -translate-x-1/2 rounded-full blur-[130px]"
          style={{ background: 'radial-gradient(ellipse, rgba(59,201,255,0.14), transparent 65%)' }}
        />
        <LightningPortrait anchor={faceRef} ready={ready} />
      </div>

      <div className="container-page relative z-10">
        <div className="grid items-center gap-14 min-[900px]:grid-cols-[1.04fr_0.96fr] min-[900px]:gap-10">
          <div className="max-w-2xl">
            <motion.div
              className="flex flex-wrap items-center gap-3"
              initial={{ opacity: 0, y: 14 }}
              animate={ready ? { opacity: 1, y: 0 } : { opacity: 0, y: 14 }}
              transition={{ duration: 0.8, delay: 0.1 }}
            >
              <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5">
                <Zap size={12} className="electric-flicker fill-accent/40 text-accent" aria-hidden />
                <span className="mono text-[10px] uppercase tracking-[0.18em] text-paper/70">
                  {ui.hero.badge}
                </span>
              </span>
            </motion.div>

            <h1 id="hero-title" className="display-1 mt-6 text-paper">
              {site.heroHeadline.map((word, index) => (
                <span key={word} className="block overflow-hidden pb-[0.055em]">
                  <motion.span
                    className={`block ${index === 1 ? 'serif-accent text-gradient text-electric text-[1.04em]' : ''}`}
                    initial={{ y: '112%' }}
                    animate={ready ? { y: 0 } : { y: '112%' }}
                    transition={{ duration: 1.15, ease: EASE, delay: 0.18 + index * 0.1 }}
                  >
                    {word}
                  </motion.span>
                </span>
              ))}
            </h1>

            <div className="mt-6 flex items-center gap-3">
              <span className="h-px w-8 bg-accent/60" />
              <div className="relative h-6 min-w-0 flex-1 overflow-hidden">
                <AnimatePresence initial={false}>
                  <motion.p
                    key={roleIndex}
                    initial={{ y: 20, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: -20, opacity: 0 }}
                    transition={{ duration: 0.45, ease: EASE }}
                    className="mono absolute inset-x-0 top-0 text-[11px] uppercase tracking-[0.2em] text-gold sm:text-xs"
                  >
                    {site.heroRoles[roleIndex]}
                  </motion.p>
                </AnimatePresence>
              </div>
            </div>

            <motion.p
              className="mt-6 max-w-xl text-[15px] leading-relaxed text-muted sm:text-base"
              initial={{ opacity: 0, y: 18 }}
              animate={ready ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }}
              transition={{ duration: 0.9, delay: 0.65 }}
            >
              {site.brandStatement}
            </motion.p>

            <motion.div
              className="mt-8 flex flex-wrap items-center gap-3"
              initial={{ opacity: 0, y: 18 }}
              animate={ready ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }}
              transition={{ duration: 0.9, delay: 0.78 }}
            >
              <Magnetic>
                <button
                  type="button"
                  onClick={() => scrollToSection('projects')}
                  className="btn btn-primary group"
                >
                  {ui.hero.explore}
                  <ArrowUpRight
                    size={15}
                    className="transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                  />
                </button>
              </Magnetic>
              <Magnetic>
                <button
                  type="button"
                  onClick={() => scrollToSection('contact')}
                  className="btn btn-ghost group"
                >
                  {ui.hero.connect}
                  <span className="h-1.5 w-1.5 rounded-full bg-accent transition-transform duration-300 group-hover:scale-150" />
                </button>
              </Magnetic>
            </motion.div>

            <motion.div
              className="hero-stats mt-8 grid max-w-md grid-cols-3 gap-4 border-t border-white/[0.07] pt-5"
              initial={{ opacity: 0 }}
              animate={ready ? { opacity: 1 } : { opacity: 0 }}
              transition={{ duration: 1, delay: 0.95 }}
            >
              {ui.hero.stats.map((item) => (
                <div key={item}>
                  <p className="mono text-[9px] uppercase leading-relaxed tracking-[0.12em] text-muted/80">
                    {item}
                  </p>
                </div>
              ))}
            </motion.div>
          </div>

          <div className="relative hidden min-[900px]:block">
            {/* The lightning portrait is drawn over this box */}
            <div
              ref={faceRef}
              id="portrait"
              role="img"
              aria-label="Hazem Sharaf · حازم شرف"
              className="relative left-1/2 aspect-square w-[min(118%,86svh)] -translate-x-1/2"
            />
          </div>
        </div>
      </div>

      <motion.button
        type="button"
        onClick={() => scrollToSection('story', 0)}
        className="scroll-cue absolute bottom-6 left-1/2 z-10 -translate-x-1/2 flex-col items-center gap-2"
        initial={{ opacity: 0 }}
        animate={ready ? { opacity: 1 } : { opacity: 0 }}
        transition={{ delay: 1.2, duration: 0.8 }}
        aria-label={ui.hero.scrollAria}
      >
        <span className="mono text-[9px] uppercase tracking-[0.28em] text-muted">{ui.hero.scrollCue}</span>
        <span className="relative h-10 w-px overflow-hidden bg-white/10">
          <motion.span
            className="absolute inset-x-0 top-0 h-3 bg-gradient-to-b from-accent to-transparent"
            animate={{ y: [-12, 40] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
          />
        </span>
        <ArrowDown size={12} className="text-muted" />
      </motion.button>
    </section>
  )
}
