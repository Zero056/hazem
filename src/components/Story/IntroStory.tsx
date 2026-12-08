import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from 'framer-motion'
import { ArrowUpRight, Pause, Play, Volume2, VolumeX, Zap } from 'lucide-react'
import { introStory, type StoryChapter } from '../../data/portfolio'
import { scrollToSection, scrollToY } from '../../hooks/useLenis'
import { createBolt, drawBolt, fitCanvas, jagged, type Bolt } from '../../lib/lightning'
import {
  crackle,
  ensureSound,
  isSoundEnabled,
  onSoundChange,
  setSoundEnabled,
  whoosh,
  zap,
} from '../../lib/electricSound'
import { cancelSpeech, chunkText, isSpeaking, speakChunk, ttsSupported, unlockSpeech } from '../../lib/voice'
import {
  claim,
  continueTour,
  emitPulse,
  onPulse,
  registerStopper,
  release,
  setStoryPlaying,
} from '../../lib/narration'
import { voiceTour } from '../../data/portfolio'

const EASE = [0.22, 1, 0.36, 1] as const
const N = introStory.length
const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms))
const voiceOf = (c: StoryChapter) => c.voice ?? `${c.title} ${c.body}`

/* ------------------------------------------------------------------ */
/* Charge core — the energy orb the story is told through             */
/* ------------------------------------------------------------------ */

function ChargeCore({ index, active }: { index: number; active: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const energy = useRef(0)
  const strikeRef = useRef<(() => void) | null>(null)

  useEffect(() => onPulse((amount) => (energy.current = Math.min(1, energy.current + amount))), [])

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx || !active) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let size = fitCanvas(canvas, ctx)
    let bolts: Bolt[] = []
    let frame = 0
    let smooth = 0
    let nextArc = 0
    let ring = 0

    strikeRef.current = () => {
      energy.current = 1
      ring = 1
      if (reduced) return
      const cx = size.width / 2
      const cy = size.height / 2
      bolts.push(
        createBolt({ x: cx + (Math.random() - 0.5) * size.width * 0.5, y: -10 }, { x: cx, y: cy }, {
          branches: 5,
          width: 2.6,
          life: 700,
          chaos: 0.3,
        }),
      )
    }

    const loop = (now: number) => {
      const { width, height } = size
      const cx = width / 2
      const cy = height / 2
      const r = Math.min(width, height) * 0.16
      smooth += (energy.current - smooth) * 0.18
      const e = smooth
      ctx.clearRect(0, 0, width, height)

      // Halo
      const halo = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 3.2)
      halo.addColorStop(0, `rgba(59,201,255,${0.28 + e * 0.35})`)
      halo.addColorStop(0.4, `rgba(124,92,255,${0.08 + e * 0.12})`)
      halo.addColorStop(1, 'rgba(8,9,13,0)')
      ctx.fillStyle = halo
      ctx.fillRect(0, 0, width, height)

      // Shock ring on chapter change
      if (ring > 0.01) {
        ctx.beginPath()
        ctx.strokeStyle = `rgba(184,243,255,${ring * 0.6})`
        ctx.lineWidth = 1.5
        ctx.arc(cx, cy, r * (1 + (1 - ring) * 2.6), 0, Math.PI * 2)
        ctx.stroke()
        ring *= 0.94
      }

      // Orbit rings
      ctx.save()
      ctx.translate(cx, cy)
      for (let k = 0; k < 3; k += 1) {
        ctx.rotate((now / (9000 + k * 4000)) * (k % 2 ? -1 : 1) * Math.PI * 2 * 0.05)
        ctx.beginPath()
        ctx.strokeStyle = `rgba(184,243,255,${0.08 + e * 0.12})`
        ctx.setLineDash([2, 10 + k * 6])
        ctx.ellipse(0, 0, r * (1.7 + k * 0.45), r * (0.55 + k * 0.2), k * 0.9, 0, Math.PI * 2)
        ctx.stroke()
      }
      ctx.restore()
      ctx.setLineDash([])

      // Core sphere
      const core = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.1, cx, cy, r * (1 + e * 0.15))
      core.addColorStop(0, 'rgba(240,252,255,0.95)')
      core.addColorStop(0.35, `rgba(120,215,255,${0.75 + e * 0.2})`)
      core.addColorStop(1, 'rgba(30,60,140,0.15)')
      ctx.beginPath()
      ctx.fillStyle = core
      ctx.arc(cx, cy, r * (1 + e * 0.15), 0, Math.PI * 2)
      ctx.fill()

      // Surface arcs — more as energy rises
      if (!reduced && (now > nextArc || Math.random() < e * 0.4)) {
        nextArc = now + 260 + Math.random() * 600
        const angle = Math.random() * Math.PI * 2
        const from = { x: cx + Math.cos(angle) * r * 0.9, y: cy + Math.sin(angle) * r * 0.9 }
        const reach = r * (1.5 + e * 1.6 + Math.random() * 0.6)
        const to = { x: cx + Math.cos(angle + (Math.random() - 0.5) * 0.6) * reach, y: cy + Math.sin(angle) * reach }
        bolts.push(createBolt(from, to, { branches: 1 + Math.round(e * 2), width: 0.9 + e * 1.2, life: 240, chaos: 0.45 }))
      }

      bolts = bolts.filter((b) => drawBolt(ctx, b, now))
      energy.current *= 0.94
      frame = requestAnimationFrame(loop)
    }

    const onResize = () => {
      size = fitCanvas(canvas, ctx)
    }
    frame = requestAnimationFrame(loop)
    window.addEventListener('resize', onResize)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', onResize)
      strikeRef.current = null
    }
  }, [active])

  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    strikeRef.current?.()
  }, [index])

  return <canvas ref={canvasRef} aria-hidden className="h-full w-full" />
}

/* ------------------------------------------------------------------ */
/* Lightning progress rail                                             */
/* ------------------------------------------------------------------ */

function Rail({
  progress,
  index,
  onJump,
}: {
  progress: MotionValue<number>
  index: number
  onJump: (i: number) => void
}) {
  const d = useMemo(() => {
    const pts = jagged({ x: 20, y: 0 }, { x: 20, y: 1000 }, 0.05, 18)
    return pts.map((p, i) => `${i ? 'L' : 'M'}${Math.max(6, Math.min(34, p.x)).toFixed(1)} ${p.y.toFixed(1)}`).join(' ')
  }, [])

  return (
    <div className="relative hidden h-[62vh] w-[150px] shrink-0 lg:block">
      <svg viewBox="0 0 40 1000" preserveAspectRatio="none" className="absolute left-0 top-0 h-full w-10" aria-hidden>
        <path d={d} fill="none" stroke="rgba(245,245,247,0.08)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        <motion.path
          d={d}
          fill="none"
          stroke="#3BC9FF"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
          style={{ pathLength: progress, filter: 'drop-shadow(0 0 6px rgba(59,201,255,0.9))' }}
        />
      </svg>
      {introStory.map((chapter, i) => {
        const lit = i <= index
        return (
          <button
            key={chapter.id}
            type="button"
            onClick={() => onJump(i)}
            className="group absolute left-0 flex -translate-y-1/2 items-center gap-3"
            style={{ top: `${(i / (N - 1)) * 100}%` }}
            aria-label={`Go to chapter ${i + 1}: ${chapter.kicker}`}
            aria-current={i === index ? 'step' : undefined}
          >
            <span className="grid w-10 place-items-center">
              <span
                className={`h-2.5 w-2.5 rounded-full border transition-all duration-500 ${
                  i === index
                    ? 'scale-150 border-gold bg-gold shadow-[0_0_14px_4px_rgba(59,201,255,0.7)]'
                    : lit
                      ? 'border-accent bg-accent/70'
                      : 'border-white/25 bg-ink'
                }`}
              />
            </span>
            <span
              className={`mono text-[10px] uppercase tracking-[0.18em] transition-colors duration-500 ${
                i === index ? 'text-paper' : 'text-muted/60 group-hover:text-muted'
              }`}
            >
              {chapter.kicker}
            </span>
          </button>
        )
      })}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Spoken text with live word highlight                                */
/* ------------------------------------------------------------------ */

function SpokenText({ text, spokenUntil, current }: { text: string; spokenUntil: number | null; current: [number, number] | null }) {
  const words = useMemo(() => {
    const out: { word: string; start: number }[] = []
    const re = /\S+/g
    let m: RegExpExecArray | null
    while ((m = re.exec(text))) out.push({ word: m[0], start: m.index })
    return out
  }, [text])

  return (
    <>
      {words.map(({ word, start }, i) => {
        const isCurrent = current !== null && start >= current[0] && start < current[1]
        const spoken = spokenUntil === null || start < spokenUntil
        return (
          <motion.span
            key={i}
            className="inline-block whitespace-pre"
            initial={{ opacity: 0, y: 14, filter: 'blur(6px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            transition={{ duration: 0.6, ease: EASE, delay: 0.35 + i * 0.012 }}
          >
            <span
              className={`transition-[color,text-shadow] duration-300 ${
                isCurrent
                  ? 'text-gold [text-shadow:0_0_18px_rgba(59,201,255,0.75)]'
                  : spoken
                    ? 'text-paper/85'
                    : 'text-paper/30'
              }`}
            >
              {word}
            </span>
            {i < words.length - 1 ? ' ' : ''}
          </motion.span>
        )
      })}
    </>
  )
}

function CountUp({ value, delay }: { value: number; delay: number }) {
  const ref = useRef<HTMLSpanElement | null>(null)
  useEffect(() => {
    const controls = animate(0, value, {
      duration: 1.4,
      delay,
      ease: EASE,
      onUpdate: (v) => {
        if (ref.current) ref.current.textContent = String(Math.round(v)).padStart(2, '0')
      },
    })
    return () => controls.stop()
  }, [value, delay])
  return <span ref={ref}>00</span>
}

/* ------------------------------------------------------------------ */
/* The story                                                           */
/* ------------------------------------------------------------------ */

export default function IntroStory() {
  const sectionRef = useRef<HTMLElement | null>(null)
  const reduced = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ['start start', 'end end'] })
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 26, mass: 0.4 })
  const ghostX = useTransform(scrollYProgress, [0, 1], ['6%', '-22%'])

  const [index, setIndex] = useState(0)
  const [inView, setInView] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [narrating, setNarrating] = useState(false)
  const [spokenUntil, setSpokenUntil] = useState<number | null>(null)
  const [current, setCurrent] = useState<[number, number] | null>(null)
  const [sound, setSound] = useState(isSoundEnabled())

  const indexRef = useRef(0)
  const runRef = useRef(0)
  const playingRef = useRef(false)
  const narrateRef = useRef(false) // narrate chapters while the visitor scrolls
  const settleRef = useRef(0)
  const lastBoundary = useRef(0)

  useEffect(() => onSoundChange(setSound), [])

  /* ---------- voice ---------- */

  const hush = useCallback(() => {
    runRef.current += 1
    cancelSpeech()
    setNarrating(false)
    setSpokenUntil(null)
    setCurrent(null)
  }, [])

  const speakChapter = useCallback(
    async (i: number) => {
      if (!ttsSupported) return
      claim('story')
      const run = ++runRef.current
      const alive = () => run === runRef.current
      const chapter = introStory[i]
      const chunks = chunkText(voiceOf(chapter))
      setNarrating(true)
      setSpokenUntil(0)
      setCurrent(null)

      let searchFrom = 0
      for (const chunk of chunks) {
        if (!alive()) return
        const offset = chapter.body.indexOf(chunk, searchFrom)
        if (offset >= 0) {
          searchFrom = offset + chunk.length
          setSpokenUntil(offset + chunk.length)
        }
        await speakChunk(chunk, {
          rate: voiceTour.rate,
          pitch: voiceTour.pitch,
          isAlive: alive,
          onWord: (start, end) => {
            if (!alive()) return
            lastBoundary.current = performance.now()
            emitPulse(0.45 + Math.random() * 0.3)
            if (Math.random() < 0.18) crackle(0.18)
            if (offset >= 0) {
              setCurrent([offset + start, offset + end])
              setSpokenUntil(offset + end)
            }
          },
        })
        if (alive()) await wait(120)
      }
      if (!alive()) return
      setNarrating(false)
      setSpokenUntil(null)
      setCurrent(null)
      if (!playingRef.current) release('story')
    },
    [],
  )

  // Keep the core flickering for voices that report no word timings.
  useEffect(() => {
    if (!narrating) return
    const id = window.setInterval(() => {
      if (performance.now() - lastBoundary.current < 400 || !isSpeaking()) return
      if (Math.random() < 0.75) emitPulse(0.18 + Math.random() * 0.35)
    }, 120)
    return () => window.clearInterval(id)
  }, [narrating])

  /* ---------- scroll geometry ---------- */

  const chapterY = useCallback((i: number) => {
    const el = sectionRef.current
    if (!el) return window.scrollY
    const top = el.getBoundingClientRect().top + window.scrollY
    const range = el.offsetHeight - window.innerHeight
    return top + range * ((i + 0.12) / N)
  }, [])

  /* ---------- autoplay ---------- */

  const stopAutoplay = useCallback(() => {
    playingRef.current = false
    setPlaying(false)
    setStoryPlaying(false)
  }, [])

  const autoplay = useCallback(
    async (from: number) => {
      unlockSpeech()
      ensureSound()
      claim('story')
      hush()
      narrateRef.current = true
      playingRef.current = true
      setPlaying(true)
      setStoryPlaying(true)

      for (let i = from; i < N; i += 1) {
        if (!playingRef.current) return
        await scrollToY(chapterY(i))
        if (!playingRef.current) return
        await wait(i === from ? 350 : 650)
        if (!playingRef.current) return
        await speakChapter(i)
        if (!playingRef.current) return
        await wait(500)
      }
      if (!playingRef.current) return
      stopAutoplay()
      release('story')
      continueTour()
    },
    [chapterY, hush, speakChapter, stopAutoplay],
  )

  // Someone else took the microphone (orb, click-to-listen).
  useEffect(
    () =>
      registerStopper('story', () => {
        playingRef.current = false
        hush()
        setPlaying(false)
        setStoryPlaying(false)
      }),
    [hush],
  )

  // Events: start tour (orb / intro button), stop from the orb.
  useEffect(() => {
    const onTour = () => void autoplay(0)
    const onStop = () => {
      stopAutoplay()
      hush()
      release('story')
    }
    window.addEventListener('hazem:tour', onTour)
    window.addEventListener('hazem:story-stop', onStop)
    return () => {
      window.removeEventListener('hazem:tour', onTour)
      window.removeEventListener('hazem:story-stop', onStop)
    }
  }, [autoplay, hush, stopAutoplay])

  // The visitor takes the wheel: autoplay yields instantly, narration follows them.
  useEffect(() => {
    const takeOver = (event: Event) => {
      if (!playingRef.current) return
      if (event instanceof KeyboardEvent && !['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' ', 'Home', 'End'].includes(event.key)) return
      stopAutoplay()
    }
    window.addEventListener('wheel', takeOver, { passive: true })
    window.addEventListener('touchstart', takeOver, { passive: true })
    window.addEventListener('keydown', takeOver)
    return () => {
      window.removeEventListener('wheel', takeOver)
      window.removeEventListener('touchstart', takeOver)
      window.removeEventListener('keydown', takeOver)
    }
  }, [stopAutoplay])

  /* ---------- chapter changes ---------- */

  useMotionValueEvent(scrollYProgress, 'change', (v) => {
    const i = Math.max(0, Math.min(N - 1, Math.floor(v * N)))
    if (i === indexRef.current) return
    indexRef.current = i
    setIndex(i)

    if (inView) {
      whoosh(0.55)
      window.setTimeout(() => zap(0.45), 140)
    }

    // Manual scrolling with narration on: speak once the visitor settles.
    if (narrateRef.current && !playingRef.current) {
      hush()
      window.clearTimeout(settleRef.current)
      settleRef.current = window.setTimeout(() => {
        if (indexRef.current === i && !playingRef.current) void speakChapter(i)
      }, 550)
    }
  })

  useEffect(() => {
    const el = sectionRef.current
    if (!el) return
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0 })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // Leaving the story while narrating manually: stop talking.
  useEffect(() => {
    if (!inView && !playingRef.current && narrating) hush()
  }, [inView, narrating, hush])

  /* ---------- controls ---------- */

  const jump = (i: number) => {
    unlockSpeech()
    if (playingRef.current) {
      void (async () => {
        stopAutoplay()
        await autoplay(i)
      })()
      return
    }
    void scrollToY(chapterY(i))
  }

  const togglePlay = () => {
    if (playingRef.current) {
      stopAutoplay()
      hush()
      release('story')
      return
    }
    void autoplay(indexRef.current === N - 1 && !narrating ? 0 : indexRef.current)
  }

  const toggleSound = () => setSoundEnabled(!sound, { byUser: true })

  const chapter = introStory[index]

  return (
    <section
      id="story"
      ref={sectionRef}
      className="story-track relative"
      style={{ ['--n' as string]: N + 1 }}
      aria-label="Introduction"
    >
      <div className="story-stage sticky top-0 flex items-center overflow-hidden">
        {/* Atmosphere */}
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute inset-0 grid-bg opacity-[0.18]" />
          <motion.div
            className="absolute inset-0"
            animate={{
              background: `radial-gradient(900px 600px at ${62 + index * 4}% ${40 + (index % 2) * 18}%, rgba(59,201,255,0.14), transparent 65%)`,
            }}
            transition={{ duration: 1.4, ease: EASE }}
          />
          <motion.p
            aria-hidden
            className="absolute bottom-[6%] left-0 whitespace-nowrap font-display text-[26vw] font-bold leading-none tracking-[-0.06em] text-transparent [-webkit-text-stroke:1px_rgba(184,243,255,0.07)]"
            style={reduced ? undefined : { x: ghostX }}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={chapter.ghost}
                className="inline-block"
                initial={{ opacity: 0, y: 60 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -60 }}
                transition={{ duration: 0.8, ease: EASE }}
              >
                {chapter.ghost}
              </motion.span>
            </AnimatePresence>
          </motion.p>
        </div>

        {/* Mobile progress */}
        <div className="absolute inset-x-5 top-20 flex gap-1.5 lg:hidden" aria-hidden>
          {introStory.map((c, i) => (
            <span
              key={c.id}
              className={`h-[3px] flex-1 rounded-full transition-colors duration-500 ${
                i < index ? 'bg-accent/70' : i === index ? 'bg-gold shadow-[0_0_10px_rgba(59,201,255,0.8)]' : 'bg-white/10'
              }`}
            />
          ))}
        </div>

        <div className="container-page relative z-10 flex items-center gap-8 lg:gap-12">
          <Rail progress={progress} index={index} onJump={jump} />

          <div className="relative min-w-0 flex-1">
            <AnimatePresence mode="wait">
              <motion.div
                key={chapter.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, y: -30, filter: 'blur(8px)' }}
                transition={{ duration: 0.45, ease: EASE }}
              >
                <motion.p
                  className="mono flex items-center gap-3 text-[11px] uppercase tracking-[0.24em] text-gold"
                  initial={{ opacity: 0, x: -14 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.6, ease: EASE }}
                >
                  <Zap size={12} className="electric-flicker fill-accent/50 text-accent" />
                  {String(index + 1).padStart(2, '0')} — {chapter.kicker}
                </motion.p>

                <h2 className="display-1 mt-5 max-w-4xl text-paper">
                  {chapter.title.split(' ').map((word, i, all) => (
                    <span key={i} className="inline-block overflow-hidden pb-[0.08em] align-bottom">
                      <motion.span
                        className={`inline-block ${i === all.length - 1 ? 'serif-accent text-gradient text-electric' : ''}`}
                        initial={{ y: '110%', rotate: 4 }}
                        animate={{ y: 0, rotate: 0 }}
                        transition={{ duration: 0.9, ease: EASE, delay: 0.08 + i * 0.07 }}
                      >
                        {word}
                      </motion.span>
                      {i < all.length - 1 ? ' ' : ''}
                    </span>
                  ))}
                </h2>

                <p className="mt-7 max-w-2xl text-[16px] leading-[1.75] sm:text-[18px]">
                  <SpokenText
                    text={chapter.body}
                    spokenUntil={narrating ? spokenUntil : null}
                    current={narrating ? current : null}
                  />
                </p>

                {chapter.stats ? (
                  <div className="mt-9 grid max-w-xl grid-cols-3 gap-4 border-t border-white/[0.08] pt-6">
                    {chapter.stats.map((stat, i) => (
                      <motion.div
                        key={stat.label}
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.7, ease: EASE, delay: 0.5 + i * 0.1 }}
                      >
                        <p className="font-display text-4xl font-semibold tracking-tight text-paper sm:text-5xl">
                          <CountUp value={stat.value} delay={0.5 + i * 0.1} />
                          <span className="text-accent">{stat.suffix ?? '+'}</span>
                        </p>
                        <p className="mono mt-2 text-[9.5px] uppercase leading-relaxed tracking-[0.14em] text-muted">
                          {stat.label}
                        </p>
                      </motion.div>
                    ))}
                  </div>
                ) : null}

                {chapter.cta ? (
                  <motion.div
                    className="mt-9 flex flex-wrap gap-3"
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.7, ease: EASE, delay: 0.6 }}
                  >
                    <button type="button" className="btn btn-primary group" onClick={() => scrollToSection('projects')}>
                      See my work
                      <ArrowUpRight size={15} className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                    </button>
                    <button type="button" className="btn btn-ghost" onClick={() => scrollToSection('contact')}>
                      Let&apos;s talk
                    </button>
                  </motion.div>
                ) : null}
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="pointer-events-none absolute right-[-10%] top-1/2 aspect-square w-[70vw] max-w-[620px] -translate-y-1/2 opacity-40 sm:opacity-60 lg:static lg:w-[38%] lg:translate-y-0 lg:opacity-100">
            <ChargeCore index={index} active={inView} />
          </div>
        </div>

        {/* Controls */}
        <div className="absolute inset-x-0 bottom-5 z-20 sm:bottom-8" data-no-speak>
          <div className="container-page flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="relative hidden h-9 w-5 rounded-full border border-white/20 sm:block" aria-hidden>
                <motion.span
                  className="absolute left-1/2 top-1.5 h-1.5 w-1 -translate-x-1/2 rounded-full bg-accent"
                  animate={reduced ? undefined : { y: [0, 12, 0], opacity: [1, 0.2, 1] }}
                  transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
                />
              </span>
              <span className="mono text-[10px] uppercase tracking-[0.2em] text-muted">
                {index < N - 1 ? 'Scroll to charge' : 'Fully charged'} · {String(index + 1).padStart(2, '0')}/
                {String(N).padStart(2, '0')}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleSound}
                className="glass grid h-10 w-10 place-items-center rounded-full text-muted transition hover:text-paper"
                aria-label={sound ? 'Mute lightning sounds' : 'Turn on lightning sounds'}
                aria-pressed={sound}
              >
                {sound ? <Volume2 size={15} /> : <VolumeX size={15} />}
              </button>
              {ttsSupported ? (
                <button type="button" onClick={togglePlay} className="btn btn-ghost !px-4 !py-2.5 text-[13px]">
                  {playing ? <Pause size={14} /> : <Play size={14} className="fill-current" />}
                  {playing ? 'Pause' : 'Play my intro'}
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
