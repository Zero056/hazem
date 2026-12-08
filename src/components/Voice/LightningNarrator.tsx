import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Pause, Play, SkipForward, Square, Volume2, VolumeX, Zap } from 'lucide-react'
import { voiceTour } from '../../data/portfolio'
import { scrollToSection } from '../../hooks/useLenis'
import { createBolt, drawBolt, type Bolt } from '../../lib/lightning'
import {
  crackle,
  ensureSound,
  getAudioContext,
  isSoundEnabled,
  onSoundChange,
  setSoundEnabled,
  startHum,
  stopHum,
  thunder,
} from '../../lib/electricSound'
import { cancelSpeech, chunkText, initVoices, isSpeaking, speakChunk, ttsSupported, unlockSpeech } from '../../lib/voice'
import { strike, type SpeakRequest } from '../Electric/ElectricLayer'
import { claim, onPulse, onStoryPlaying, registerStopper, release, startTour, stopStory } from '../../lib/narration'

const EASE = [0.22, 1, 0.36, 1] as const
const ORB_CANVAS = 240

type Status = 'idle' | 'playing' | 'paused'
type Mode = 'tour' | 'snippet'
type Caption = { label: string; sentences: string[] }

const segments = voiceTour.segments
const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms))


/**
 * The lightning narrator: a charged orb that speaks.
 *  - Tour mode: introduces Hazem, then walks through the work section by section.
 *  - Snippet mode: reads whatever text or card the visitor clicks.
 * It arcs and crackles in time with the words, with live captions.
 */
export default function LightningNarrator({ ready }: { ready: boolean }) {
  const [status, setStatus] = useState<Status>('idle')
  const [mode, setMode] = useState<Mode>('tour')
  const [seg, setSeg] = useState(0)
  const [caption, setCaption] = useState<Caption>({ label: segments[0].label, sentences: [] })
  const [sent, setSent] = useState(0)
  const [word, setWord] = useState<[number, number] | null>(null)
  const [sound, setSound] = useState(isSoundEnabled())

  const runRef = useRef(0)
  const tourPosRef = useRef({ seg: 0, sent: 0 })
  const tourActiveRef = useRef(false)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const energyRef = useRef(0)
  const lastBoundaryRef = useRef(0)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const coreRef = useRef<HTMLSpanElement | null>(null)

  const supported = ttsSupported || segments.every((s) => s.audio)

  useEffect(() => initVoices(voiceTour.preferredVoices), [])
  useEffect(() => onSoundChange(setSound), [])
  const [storyPlaying, setStoryPlaying] = useState(false)
  useEffect(() => onStoryPlaying(setStoryPlaying), [])

  /* ---------- energy: the orb's visible "voice" ---------- */

  const pulse = useCallback((amount: number) => {
    energyRef.current = Math.min(1, energyRef.current + amount)
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = ORB_CANVAS * dpr
    canvas.height = ORB_CANVAS * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    const c = ORB_CANVAS / 2
    let bolts: Bolt[] = []
    let frame = 0
    let idleArc = performance.now() + 2500
    let smooth = 0
    const samples = new Uint8Array(512)

    const loop = (now: number) => {
      const analyser = analyserRef.current
      if (analyser) {
        analyser.getByteTimeDomainData(samples)
        let sum = 0
        for (let i = 0; i < samples.length; i += 1) {
          const v = (samples[i] - 128) / 128
          sum += v * v
        }
        energyRef.current = Math.max(energyRef.current, Math.min(1, Math.sqrt(sum / samples.length) * 4.5))
      }

      // Ease toward the target so the glow breathes instead of jumping.
      smooth += (energyRef.current - smooth) * 0.25
      const e = smooth
      ctx.clearRect(0, 0, ORB_CANVAS, ORB_CANVAS)

      const glow = ctx.createRadialGradient(c, c, 10, c, c, c)
      glow.addColorStop(0, `rgba(59,201,255,${0.2 + e * 0.45})`)
      glow.addColorStop(0.35, `rgba(124,92,255,${0.05 + e * 0.16})`)
      glow.addColorStop(1, 'rgba(59,201,255,0)')
      ctx.fillStyle = glow
      ctx.fillRect(0, 0, ORB_CANVAS, ORB_CANVAS)

      if (!reduced) {
        const spawn = e > 0.1 && Math.random() < e * 0.5
        const idle = now > idleArc
        if (spawn || idle) {
          if (idle) idleArc = now + 2200 + Math.random() * 3500
          const angle = Math.random() * Math.PI * 2
          const reach = 44 + (idle ? 18 : e * 68) + Math.random() * 10
          bolts.push(
            createBolt(
              { x: c + Math.cos(angle) * 24, y: c + Math.sin(angle) * 24 },
              { x: c + Math.cos(angle) * reach, y: c + Math.sin(angle) * reach },
              { branches: e > 0.5 ? 2 : 1, width: 0.8 + e, life: 200 + Math.random() * 160, chaos: 0.45 },
            ),
          )
        }
        bolts = bolts.filter((bolt) => drawBolt(ctx, bolt, now))
      }

      if (coreRef.current) {
        coreRef.current.style.transform = `scale(${1 + e * 0.2})`
        coreRef.current.style.filter = `drop-shadow(0 0 ${6 + e * 16}px rgba(59,201,255,${0.5 + e * 0.5}))`
      }

      energyRef.current *= 0.9
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [])

  // Many voices fire no word events; keep the orb talking anyway.
  useEffect(() => {
    if (status !== 'playing') return
    const id = window.setInterval(() => {
      if (audioRef.current) return
      if (performance.now() - lastBoundaryRef.current < 400) return
      if (!isSpeaking()) return
      if (Math.random() < 0.75) pulse(0.2 + Math.random() * 0.4)
      if (Math.random() < 0.08) crackle(0.15)
    }, 120)
    return () => window.clearInterval(id)
  }, [status, pulse])

  /* ---------- low-level playback ---------- */

  const halt = useCallback(() => {
    runRef.current += 1
    cancelSpeech()
    audioRef.current?.pause()
    stopHum()
  }, [])

  const begin = useCallback(() => {
    claim('narrator')
    halt()
    unlockSpeech()
    ensureSound()
    const run = runRef.current
    return () => run === runRef.current
  }, [halt])

  const playRecording = useCallback((src: string) => {
    return new Promise<void>((resolve) => {
      const el = new Audio(`${import.meta.env.BASE_URL}${src}`)
      audioRef.current = el
      const ctx = getAudioContext()
      if (ctx) {
        try {
          const node = ctx.createMediaElementSource(el)
          const analyser = ctx.createAnalyser()
          analyser.fftSize = 1024
          node.connect(analyser)
          analyser.connect(ctx.destination)
          analyserRef.current = analyser
        } catch {
          /* analyser is optional; audio still plays */
        }
      }
      const done = () => {
        analyserRef.current = null
        audioRef.current = null
        resolve()
      }
      el.onended = done
      el.onerror = done
      el.onpause = () => {
        if (!el.ended) done()
      }
      void el.play().catch(done)
    })
  }, [])

  /** Reads sentences in order, updating the captions. */
  const readLines = useCallback(
    async (sentences: string[], from: number, alive: () => boolean, onLine?: (index: number) => void) => {
      for (let k = from; k < sentences.length; k += 1) {
        if (!alive()) return
        onLine?.(k)
        setSent(k)
        setWord(null)
        await speakChunk(sentences[k], {
          rate: voiceTour.rate,
          pitch: voiceTour.pitch,
          isAlive: alive,
          onWord: (start, end) => {
            if (!alive()) return
            lastBoundaryRef.current = performance.now()
            setWord([start, end])
            pulse(0.5 + Math.random() * 0.35)
            if (Math.random() < 0.22) crackle(0.2)
          },
        })
        if (alive() && k < sentences.length - 1) await wait(140)
      }
    },
    [pulse],
  )

  /* ---------- tour ---------- */

  const announce = useCallback(
    (section: string) => {
      scrollToSection(section)
      thunder(0.4)
      pulse(1)
      window.setTimeout(() => {
        const heading =
          document.getElementById(section === 'home' ? 'hero-title' : `${section}-title`) ??
          document.getElementById(section)
        const rect = heading?.getBoundingClientRect()
        if (rect && rect.bottom > 0 && rect.top < window.innerHeight) {
          strike(rect.left + Math.min(rect.width, 420) * (0.25 + Math.random() * 0.5), rect.top + 12)
        }
      }, 950)
    },
    [pulse],
  )

  const playTour = useCallback(
    async (fromSeg: number, fromSent: number) => {
      const alive = begin()
      tourActiveRef.current = true
      setMode('tour')
      setStatus('playing')
      startHum()

      for (let s = fromSeg; s < segments.length; s += 1) {
        if (!alive()) return
        const segment = segments[s]
        const resuming = s === fromSeg && fromSent > 0
        const sentences = segment.audio ? [segment.text] : chunkText(segment.text)
        tourPosRef.current = { seg: s, sent: resuming ? fromSent : 0 }
        setSeg(s)
        setCaption({ label: segment.label, sentences })
        setSent(resuming ? fromSent : 0)
        setWord(null)

        if (!resuming) {
          announce(segment.section)
          await wait(s === fromSeg ? 450 : 1000)
        }
        if (!alive()) return

        if (segment.audio) await playRecording(segment.audio)
        else
          await readLines(sentences, resuming ? fromSent : 0, alive, (k) => {
            tourPosRef.current = { seg: s, sent: k }
          })
        if (!alive()) return
        await wait(400)
      }

      if (!alive()) return
      stopHum()
      thunder(0.3)
      release('narrator')
      tourActiveRef.current = false
      tourPosRef.current = { seg: 0, sent: 0 }
      setStatus('idle')
      setSeg(0)
      setWord(null)
    },
    [announce, begin, playRecording, readLines],
  )

  /* ---------- snippet (click-to-listen) ---------- */

  const restoreTourCaption = useCallback(() => {
    const { seg: s, sent: k } = tourPosRef.current
    const segment = segments[s]
    setMode('tour')
    setSeg(s)
    setCaption({ label: segment.label, sentences: segment.audio ? [segment.text] : chunkText(segment.text) })
    setSent(k)
    setWord(null)
  }, [])

  const playSnippet = useCallback(
    async ({ text, label }: SpeakRequest) => {
      const alive = begin()
      const sentences = chunkText(text)
      setMode('snippet')
      setStatus('playing')
      setCaption({ label, sentences })
      setSent(0)
      setWord(null)
      pulse(1)
      startHum()

      await wait(60)
      await readLines(sentences, 0, alive)
      if (!alive()) return

      stopHum()
      if (tourActiveRef.current) {
        restoreTourCaption()
        setStatus('paused')
      } else {
        release('narrator')
        await wait(900)
        if (alive()) setStatus('idle')
      }
    },
    [begin, pulse, readLines, restoreTourCaption],
  )

  // Events from the rest of the page.
  useEffect(() => {
    const onSpeak = (event: Event) => void playSnippet((event as CustomEvent<SpeakRequest>).detail)
    // The intro story finished: carry on through the work.
    const onContinue = () => void playTour(0, 0)
    const onPulseIn = onPulse(pulse)
    window.addEventListener('hazem:speak', onSpeak)
    window.addEventListener('hazem:tour-continue', onContinue)
    return () => {
      onPulseIn()
      window.removeEventListener('hazem:speak', onSpeak)
      window.removeEventListener('hazem:tour-continue', onContinue)
    }
  }, [playSnippet, playTour, pulse])

  useEffect(() => () => halt(), [halt])

  /* ---------- controls ---------- */

  const pause = () => {
    halt()
    release('narrator')
    if (tourActiveRef.current) {
      restoreTourCaption()
      setStatus('paused')
    } else {
      setStatus('idle')
    }
  }

  const stop = () => {
    halt()
    release('narrator')
    tourActiveRef.current = false
    tourPosRef.current = { seg: 0, sent: 0 }
    setStatus('idle')
    setMode('tour')
    setSeg(0)
    setWord(null)
  }

  const next = () => {
    const target = (mode === 'snippet' ? tourPosRef.current.seg : seg) + 1
    if (target >= segments.length) stop()
    else void playTour(target, 0)
  }

  // When the intro story takes the microphone, quietly step aside.
  const pauseRef = useRef(pause)
  pauseRef.current = pause
  useEffect(() => registerStopper('narrator', () => pauseRef.current()), [])

  const toggle = () => {
    if (storyPlaying) stopStory()
    else if (status === 'playing') pause()
    else if (status === 'paused') void playTour(tourPosRef.current.seg, tourPosRef.current.sent)
    else startTour() // the intro story introduces me first, then hands back
  }

  const toggleSound = () => {
    const nextValue = !sound
    setSoundEnabled(nextValue, { byUser: true })
    if (nextValue && status === 'playing') startHum()
  }

  if (!supported) return null

  const active = status !== 'idle'
  const header =
    mode === 'snippet'
      ? `Listening · ${caption.label}`
      : `${status === 'playing' ? 'Live' : 'Paused'} · ${String(seg + 1).padStart(2, '0')}/${String(
          segments.length,
        ).padStart(2, '0')} · ${caption.label}`

  return (
    <motion.div
      data-no-speak
      className="fixed bottom-4 right-4 z-[90] flex flex-col items-end gap-3 sm:bottom-6 sm:right-6"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      initial={{ opacity: 0, y: 24 }}
      animate={ready ? { opacity: 1, y: 0 } : { opacity: 0, y: 24 }}
      transition={{ duration: 0.9, ease: EASE, delay: ready ? 0.6 : 0 }}
    >
      <AnimatePresence>
        {active ? (
          <motion.div
            key="captions"
            layout
            className="glass w-[min(380px,calc(100vw-2rem))] rounded-2xl p-4 shadow-card"
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.45, ease: EASE }}
            role="region"
            aria-label="Voice captions"
          >
            <div className="flex items-center justify-between gap-3">
              <p className="mono flex min-w-0 items-center gap-2 text-[10px] uppercase tracking-[0.18em] text-muted">
                <span
                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                    status === 'playing' ? 'bg-accent shadow-[0_0_10px_2px_rgba(59,201,255,0.7)]' : 'bg-muted/50'
                  }`}
                />
                <span className="truncate">{header}</span>
              </p>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={toggleSound}
                  className="grid h-7 w-7 place-items-center rounded-full text-muted transition hover:bg-white/[0.06] hover:text-paper"
                  aria-label={sound ? 'Mute electric sound effects' : 'Turn on electric sound effects'}
                  aria-pressed={sound}
                >
                  {sound ? <Volume2 size={14} /> : <VolumeX size={14} />}
                </button>
                <button
                  type="button"
                  onClick={stop}
                  className="grid h-7 w-7 place-items-center rounded-full text-muted transition hover:bg-white/[0.06] hover:text-paper"
                  aria-label="Stop voice"
                >
                  <Square size={12} />
                </button>
              </div>
            </div>

            <AnimatePresence mode="wait" initial={false}>
              <motion.p
                key={`${mode}-${caption.label}-${seg}`}
                className="mt-3 max-h-[38vh] overflow-y-auto text-[14px] leading-relaxed text-muted/70"
                data-lenis-prevent
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.3, ease: EASE }}
              >
                {caption.sentences.map((sentence, index) => {
                  if (index !== sent) {
                    return (
                      <span key={index} className={`transition-colors duration-500 ${index < sent ? 'text-muted' : ''}`}>
                        {sentence}{' '}
                      </span>
                    )
                  }
                  if (!word) {
                    return (
                      <span key={index} className="text-paper transition-colors duration-500">
                        {sentence}{' '}
                      </span>
                    )
                  }
                  return (
                    <span key={index} className="text-paper">
                      {sentence.slice(0, word[0])}
                      <span className="rounded-sm bg-accent/20 text-gold shadow-[0_0_12px_rgba(59,201,255,0.35)]">
                        {sentence.slice(word[0], word[1])}
                      </span>
                      {sentence.slice(word[1])}{' '}
                    </span>
                  )
                })}
              </motion.p>
            </AnimatePresence>

            <div className="mt-4 flex items-center gap-3">
              <div className="flex flex-1 gap-1" aria-hidden>
                {segments.map((s, index) => {
                  const current = mode === 'snippet' ? tourPosRef.current.seg : seg
                  const lit = tourActiveRef.current || mode === 'tour'
                  return (
                    <span
                      key={s.section}
                      className={`h-[3px] flex-1 rounded-full transition-colors duration-500 ${
                        !lit ? 'bg-white/10' : index < current ? 'bg-accent/70' : index === current ? 'bg-gold' : 'bg-white/10'
                      }`}
                    />
                  )
                })}
              </div>
              {status === 'paused' ? (
                <button
                  type="button"
                  onClick={toggle}
                  className="mono rounded-full border border-accent/30 px-3 py-1 text-[10px] uppercase tracking-[0.14em] text-gold transition hover:bg-accent/10"
                >
                  Resume tour
                </button>
              ) : null}
              <button
                type="button"
                onClick={next}
                className="grid h-7 w-7 place-items-center rounded-full text-muted transition hover:bg-white/[0.06] hover:text-paper"
                aria-label="Next section of the tour"
              >
                <SkipForward size={14} />
              </button>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <div className="flex items-center gap-3">
        <AnimatePresence>
          {!active && !storyPlaying ? (
            <motion.button
              key="invite"
              type="button"
              onClick={toggle}
              className="glass hidden rounded-full px-4 py-2 text-left sm:block"
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              transition={{ duration: 0.4, ease: EASE }}
            >
              <span className="mono block text-[9px] uppercase tracking-[0.2em] text-muted">
                Click any text to hear it
              </span>
              <span className="block text-[13px] text-paper">or let the lightning tell my story</span>
            </motion.button>
          ) : null}
        </AnimatePresence>

        <button
          type="button"
          onClick={toggleSound}
          className="glass grid h-9 w-9 place-items-center rounded-full text-muted transition hover:text-paper"
          aria-label={sound ? 'Mute lightning sounds' : 'Turn on lightning sounds'}
          aria-pressed={sound}
          title={sound ? 'Mute lightning sounds' : 'Turn on lightning sounds'}
        >
          {sound ? <Volume2 size={15} /> : <VolumeX size={15} />}
        </button>

        <div className="relative h-16 w-16">
          <canvas
            ref={canvasRef}
            aria-hidden
            className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
            style={{ width: ORB_CANVAS, height: ORB_CANVAS }}
          />
          <button
            type="button"
            onClick={toggle}
            className="relative grid h-16 w-16 place-items-center rounded-full border border-accent/40 bg-[radial-gradient(circle_at_50%_35%,rgba(59,201,255,0.28),rgba(8,9,13,0.92)_70%)] backdrop-blur-xl transition hover:border-accent/80"
            aria-label={
              status === 'playing' || storyPlaying ? 'Pause voice' : status === 'paused' ? 'Resume voice tour' : 'Play voice tour'
            }
          >
            <span ref={coreRef} className="grid place-items-center">
              {status === 'idle' && !storyPlaying ? (
                <Zap size={26} className="fill-accent/50 text-[#EAFBFF]" />
              ) : status === 'playing' || storyPlaying ? (
                <Pause size={22} className="fill-[#EAFBFF] text-[#EAFBFF]" />
              ) : (
                <Play size={22} className="ml-0.5 fill-[#EAFBFF] text-[#EAFBFF]" />
              )}
            </span>
          </button>
        </div>
      </div>
    </motion.div>
  )
}
