import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Pause, Play, SkipForward, Square, Volume2, VolumeX, Zap } from 'lucide-react'
import { voiceTour, type VoiceSegment } from '../../data/portfolio'
import { scrollToSection } from '../../hooks/useLenis'
import { createBolt, drawBolt, type Bolt } from '../../lib/lightning'
import {
  crackle,
  getAudioContext,
  isSoundEnabled,
  onSoundChange,
  setSoundEnabled,
  startHum,
  stopHum,
  thunder,
} from '../../lib/electricSound'
import { strike } from '../Electric/ElectricLayer'

const EASE = [0.22, 1, 0.36, 1] as const
const ORB_CANVAS = 240

type Status = 'idle' | 'playing' | 'paused'

const segments = voiceTour.segments
const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms))

function splitSentences(text: string) {
  return (text.match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g) ?? [text]).map((s) => s.trim()).filter(Boolean)
}

function pickVoice(voices: SpeechSynthesisVoice[]) {
  const english = voices.filter((v) => /^en([-_]|$)/i.test(v.lang))
  const pool = english.length ? english : voices
  const score = (v: SpeechSynthesisVoice) => {
    let s = 0
    const preferred = voiceTour.preferredVoices.findIndex((name) => v.name.includes(name))
    if (preferred >= 0) s += 100 - preferred * 5
    if (/natural|neural|online/i.test(v.name)) s += 60
    if (/google/i.test(v.name)) s += 20
    if (!v.localService) s += 10
    return s
  }
  return [...pool].sort((a, b) => score(b) - score(a))[0] ?? null
}

/**
 * The lightning narrator: a charged orb that tells the portfolio's story out
 * loud. It speaks each section's existing description, scrolls there, calls a
 * strike down on the heading and arcs + crackles in time with the words.
 */
export default function LightningNarrator({ ready }: { ready: boolean }) {
  const [status, setStatus] = useState<Status>('idle')
  const [seg, setSeg] = useState(0)
  const [sent, setSent] = useState(0)
  const [word, setWord] = useState<[number, number] | null>(null)
  const [sound, setSound] = useState(isSoundEnabled())
  const [supported, setSupported] = useState(false)

  const runRef = useRef(0)
  const posRef = useRef({ seg: 0, sent: 0 })
  const voiceRef = useRef<SpeechSynthesisVoice | null>(null)
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const energyRef = useRef(0)
  const lastBoundaryRef = useRef(0)
  const userMutedRef = useRef(false)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const coreRef = useRef<HTMLSpanElement | null>(null)

  /* ---------- capabilities & voices ---------- */

  useEffect(() => {
    const hasTts = 'speechSynthesis' in window
    setSupported(hasTts || segments.every((s) => s.audio))
    if (!hasTts) return
    const load = () => {
      voiceRef.current = pickVoice(window.speechSynthesis.getVoices())
    }
    load()
    window.speechSynthesis.addEventListener('voiceschanged', load)
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', load)
      window.speechSynthesis.cancel()
    }
  }, [])

  useEffect(() => onSoundChange(setSound), [])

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
    const samples = new Uint8Array(512)

    const loop = (now: number) => {
      // Recorded audio drives the energy from its real loudness.
      const analyser = analyserRef.current
      if (analyser) {
        analyser.getByteTimeDomainData(samples)
        let sum = 0
        for (let i = 0; i < samples.length; i += 1) {
          const v = (samples[i] - 128) / 128
          sum += v * v
        }
        const rms = Math.sqrt(sum / samples.length)
        energyRef.current = Math.max(energyRef.current, Math.min(1, rms * 4.5))
      }

      const e = energyRef.current
      ctx.clearRect(0, 0, ORB_CANVAS, ORB_CANVAS)

      const glow = ctx.createRadialGradient(c, c, 10, c, c, c)
      glow.addColorStop(0, `rgba(59,201,255,${0.22 + e * 0.45})`)
      glow.addColorStop(0.35, `rgba(124,92,255,${0.06 + e * 0.16})`)
      glow.addColorStop(1, 'rgba(59,201,255,0)')
      ctx.fillStyle = glow
      ctx.fillRect(0, 0, ORB_CANVAS, ORB_CANVAS)

      if (!reduced) {
        const spawn = e > 0.08 && Math.random() < e * 0.55
        const idle = now > idleArc
        if (spawn || idle) {
          if (idle) idleArc = now + 2200 + Math.random() * 3500
          const angle = Math.random() * Math.PI * 2
          const reach = 44 + (idle ? 18 : e * 68) + Math.random() * 10
          bolts.push(
            createBolt(
              { x: c + Math.cos(angle) * 24, y: c + Math.sin(angle) * 24 },
              { x: c + Math.cos(angle) * reach, y: c + Math.sin(angle) * reach },
              { branches: e > 0.5 ? 2 : 1, width: 0.8 + e, life: 180 + Math.random() * 160, chaos: 0.45 },
            ),
          )
        }
        bolts = bolts.filter((bolt) => drawBolt(ctx, bolt, now))
      }

      if (coreRef.current) {
        coreRef.current.style.transform = `scale(${1 + e * 0.22})`
        coreRef.current.style.filter = `drop-shadow(0 0 ${6 + e * 18}px rgba(59,201,255,${0.5 + e * 0.5}))`
      }

      energyRef.current = e * 0.9
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [])

  // Browser voices often fire no word events; keep the orb talking anyway.
  useEffect(() => {
    if (status !== 'playing') return
    const id = window.setInterval(() => {
      if (audioRef.current) return
      if (performance.now() - lastBoundaryRef.current < 400) return
      if (!window.speechSynthesis?.speaking) return
      if (Math.random() < 0.78) pulse(0.25 + Math.random() * 0.45)
      if (Math.random() < 0.12) crackle(0.2)
    }, 115)
    return () => window.clearInterval(id)
  }, [status, pulse])

  /* ---------- playback ---------- */

  const speak = useCallback(
    (text: string) =>
      new Promise<void>((resolve) => {
        const u = new SpeechSynthesisUtterance(text)
        if (voiceRef.current) u.voice = voiceRef.current
        u.lang = voiceRef.current?.lang ?? 'en-US'
        u.rate = voiceTour.rate
        u.pitch = voiceTour.pitch
        u.onboundary = (event) => {
          if (event.name && event.name !== 'word') return
          lastBoundaryRef.current = performance.now()
          const length = event.charLength || (text.slice(event.charIndex).match(/^\S+/)?.[0].length ?? 0)
          setWord([event.charIndex, event.charIndex + length])
          pulse(0.55 + Math.random() * 0.35)
          if (Math.random() < 0.3) crackle(0.25)
        }
        u.onend = () => resolve()
        u.onerror = () => resolve()
        utteranceRef.current = u // keeps the utterance alive (Chrome GC bug)
        window.speechSynthesis.speak(u)
      }),
    [pulse],
  )

  const playRecording = useCallback((src: string) => {
    return new Promise<void>((resolve) => {
      const el = new Audio(`${import.meta.env.BASE_URL}${src}`)
      el.crossOrigin = 'anonymous'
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

  const announce = useCallback((segment: VoiceSegment) => {
    scrollToSection(segment.section)
    thunder(0.45)
    pulse(1)
    window.setTimeout(() => {
      const heading =
        document.getElementById(segment.section === 'home' ? 'hero-title' : `${segment.section}-title`) ??
        document.getElementById(segment.section)
      const rect = heading?.getBoundingClientRect()
      if (rect && rect.bottom > 0 && rect.top < window.innerHeight) {
        strike(rect.left + Math.min(rect.width, 420) * (0.25 + Math.random() * 0.5), rect.top + 12)
      }
    }, 950)
  }, [pulse])

  const halt = useCallback(() => {
    runRef.current += 1
    window.speechSynthesis?.cancel()
    audioRef.current?.pause()
    stopHum()
  }, [])

  const play = useCallback(
    async (fromSeg: number, fromSent: number) => {
      halt()
      const run = runRef.current
      const alive = () => run === runRef.current

      if (!userMutedRef.current && !isSoundEnabled()) setSoundEnabled(true)
      setStatus('playing')
      startHum()

      for (let s = fromSeg; s < segments.length; s += 1) {
        if (!alive()) return
        const segment = segments[s]
        const resuming = s === fromSeg && fromSent > 0
        posRef.current = { seg: s, sent: resuming ? fromSent : 0 }
        setSeg(s)
        setSent(resuming ? fromSent : 0)
        setWord(null)

        if (!resuming) {
          announce(segment)
          await wait(s === 0 && fromSeg === 0 ? 500 : 900)
        } else {
          await wait(150)
        }
        if (!alive()) return

        if (segment.audio) {
          await playRecording(segment.audio)
        } else {
          const sentences = splitSentences(segment.text)
          for (let k = resuming ? fromSent : 0; k < sentences.length; k += 1) {
            if (!alive()) return
            posRef.current = { seg: s, sent: k }
            setSent(k)
            setWord(null)
            await speak(sentences[k])
          }
        }
        if (!alive()) return
        await wait(350)
      }

      if (!alive()) return
      stopHum()
      thunder(0.3)
      setStatus('idle')
      setSeg(0)
      setSent(0)
      setWord(null)
      posRef.current = { seg: 0, sent: 0 }
    },
    [announce, halt, playRecording, speak],
  )

  const pause = () => {
    halt()
    setStatus('paused')
  }

  const stop = () => {
    halt()
    setStatus('idle')
    setSeg(0)
    setSent(0)
    setWord(null)
    posRef.current = { seg: 0, sent: 0 }
  }

  const next = () => {
    const target = posRef.current.seg + 1
    if (target >= segments.length) stop()
    else void play(target, 0)
  }

  const toggle = () => {
    if (status === 'playing') pause()
    else if (status === 'paused') void play(posRef.current.seg, posRef.current.sent)
    else void play(0, 0)
  }

  const toggleSound = () => {
    const nextValue = !sound
    userMutedRef.current = !nextValue
    setSoundEnabled(nextValue)
    if (nextValue && status === 'playing') startHum()
  }

  useEffect(() => () => halt(), [halt])

  if (!supported) return null

  const segment = segments[seg]
  const sentences = segment.audio ? [segment.text] : splitSentences(segment.text)
  const active = status !== 'idle'

  return (
    <motion.div
      className="fixed bottom-4 right-4 z-[90] flex flex-col items-end gap-3 sm:bottom-6 sm:right-6"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      initial={{ opacity: 0, y: 24 }}
      animate={ready ? { opacity: 1, y: 0 } : { opacity: 0, y: 24 }}
      transition={{ duration: 0.9, ease: EASE, delay: ready ? 1.4 : 0 }}
    >
      <AnimatePresence>
        {active ? (
          <motion.div
            key="captions"
            className="glass w-[min(380px,calc(100vw-2rem))] rounded-2xl p-4 shadow-card"
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.45, ease: EASE }}
            role="region"
            aria-label="Voice tour captions"
          >
            <div className="flex items-center justify-between gap-3">
              <p className="mono flex items-center gap-2 text-[10px] uppercase tracking-[0.18em] text-muted">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${status === 'playing' ? 'bg-accent shadow-[0_0_10px_2px_rgba(59,201,255,0.7)]' : 'bg-muted/50'}`}
                />
                {status === 'playing' ? 'Live' : 'Paused'} · {String(seg + 1).padStart(2, '0')}/
                {String(segments.length).padStart(2, '0')} · {segment.label}
              </p>
              <div className="flex items-center gap-1">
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
                  aria-label="Stop voice tour"
                >
                  <Square size={12} />
                </button>
              </div>
            </div>

            <p className="mt-3 text-[14px] leading-relaxed text-muted/70" aria-live="off">
              {sentences.map((sentence, index) => {
                const current = index === sent
                if (!current) {
                  return (
                    <span key={index} className={index < sent ? 'text-muted' : undefined}>
                      {sentence}{' '}
                    </span>
                  )
                }
                if (!word) {
                  return (
                    <span key={index} className="text-paper">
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
            </p>

            <div className="mt-4 flex items-center gap-3">
              <div className="flex flex-1 gap-1" aria-hidden>
                {segments.map((s, index) => (
                  <span
                    key={s.section}
                    className={`h-[3px] flex-1 rounded-full transition-colors duration-500 ${
                      index < seg ? 'bg-accent/70' : index === seg ? 'bg-gold' : 'bg-white/10'
                    }`}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={next}
                className="grid h-7 w-7 place-items-center rounded-full text-muted transition hover:bg-white/[0.06] hover:text-paper"
                aria-label="Skip to next section"
              >
                <SkipForward size={14} />
              </button>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <div className="flex items-center gap-3">
        <AnimatePresence>
          {!active ? (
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
              <span className="mono block text-[9px] uppercase tracking-[0.2em] text-muted">Voice tour</span>
              <span className="block text-[13px] text-paper">Let the lightning tell my story</span>
            </motion.button>
          ) : null}
        </AnimatePresence>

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
              status === 'playing' ? 'Pause voice tour' : status === 'paused' ? 'Resume voice tour' : 'Play voice tour'
            }
          >
            <span ref={coreRef} className="grid place-items-center transition-transform duration-75">
              {status === 'idle' ? (
                <Zap size={26} className="fill-accent/50 text-[#EAFBFF]" />
              ) : status === 'playing' ? (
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
