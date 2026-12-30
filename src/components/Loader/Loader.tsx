import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, ArrowRight, Compass, Zap } from 'lucide-react'
import { ui, voiceTour, type Lang } from '../../data/portfolio'
import { ensureSound, thunder, whoosh, zap } from '../../lib/electricSound'
import { cancelSpeech, initVoices, speakChunk, unlockSpeech } from '../../lib/voice'
import { emitPulse, setTalking, startTour, type Mood } from '../../lib/narration'
import NoVoiceHint from '../Voice/NoVoiceHint'
import ZeroMark from '../Voice/ZeroMark'
import { createBolt, drawBolt, fitCanvas, type Bolt } from '../../lib/lightning'
import { useLang } from '../../i18n'
import LightningFigure, { newDrive } from '../Voice/LightningFigure'
import LightningPortrait from '../Portrait/LightningPortrait'

const EASE = [0.22, 1, 0.36, 1] as const

type Step = 'hello' | 'lang' | 'mode'

/** Types text out letter by letter; the character's mouth moves with it. */
function Typed({ text, delay = 0, className = '' }: { text: string; delay?: number; className?: string }) {
  const [count, setCount] = useState(0)
  useEffect(() => {
    setCount(0)
    let timer = 0
    const start = window.setTimeout(() => {
      timer = window.setInterval(() => {
        setCount((c) => {
          if (c >= text.length) {
            window.clearInterval(timer)
            return c
          }
          if (c % 2 === 0) emitPulse(0.35)
          return c + 1
        })
      }, 26)
    }, delay)
    return () => {
      window.clearTimeout(start)
      window.clearInterval(timer)
    }
  }, [text, delay])
  const done = count >= text.length
  // The character's mouth moves while its line is being written out.
  useEffect(() => {
    setTalking('gate-typing', !done && count > 0)
    return () => setTalking('gate-typing', false)
  }, [done, count])
  return (
    <span className={`${className} ${done ? '' : 'gate-caret'}`}>
      {text.slice(0, count)}
      <span className="invisible">{text.slice(count)}</span>
    </span>
  )
}

/**
 * The welcome gate: Hazem's portrait made of lightning, with Zer0, the site's
 * guide, as the host:
 *  1. it waves and says hi, with a Start button;
 *  2. the visitor picks English or العربية;
 *  3. they choose the narrated intro or exploring on their own.
 * Every click is also the user gesture browsers need before sound or speech.
 */
export default function Loader({ onComplete }: { onComplete: () => void }) {
  const { lang, setLang } = useLang()
  const [step, setStep] = useState<Step>('hello')
  const [leaving, setLeaving] = useState(false)
  const [flash, setFlash] = useState(0)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const strikeRef = useRef<(x: number, y: number, big?: boolean) => void>(() => undefined)
  const withVoice = useRef(false)
  const drive = useRef(newDrive('happy'))
  const moodTimer = useRef(0)
  const faceRef = useRef<HTMLDivElement>(null)
  const surge = useRef(0)
  const [figureScale] = useState(() => (window.matchMedia('(min-width: 640px)').matches ? 0.62 : 0.36))

  const feel = (mood: Mood, ms?: number, then: Mood = 'neutral') => {
    window.clearTimeout(moodTimer.current)
    drive.current.mood = mood
    if (ms) moodTimer.current = window.setTimeout(() => (drive.current.mood = then), ms)
  }

  const say = (text: string) => {
    cancelSpeech()
    void speakChunk(text, { rate: voiceTour.rate, pitch: voiceTour.pitch })
  }

  useEffect(() => initVoices(voiceTour.preferredVoices, voiceTour.lang), [lang])
  useEffect(() => () => window.clearTimeout(moodTimer.current), [])

  // Ambient storm behind the gate, plus big strikes on demand.
  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let size = fitCanvas(canvas, ctx)
    let bolts: Bolt[] = []
    let next = 0
    let frame = 0

    strikeRef.current = (x, y, big = false) => {
      if (reduced) return
      bolts.push(
        createBolt({ x: x + (Math.random() - 0.5) * 240, y: -20 }, { x, y }, {
          branches: big ? 6 : 4,
          width: big ? 3.4 : 2.4,
          life: big ? 900 : 650,
          chaos: 0.3,
        }),
      )
    }

    const loop = (now: number) => {
      ctx.clearRect(0, 0, size.width, size.height)
      if (!reduced && now > next) {
        next = now + 600 + Math.random() * 1000
        const x = Math.random() * size.width
        const y = Math.random() * size.height
        const a = Math.random() * Math.PI * 2
        const len = 60 + Math.random() * 120
        bolts.push(
          createBolt({ x, y }, { x: x + Math.cos(a) * len, y: y + Math.sin(a) * len }, {
            branches: 1,
            width: 1,
            life: 260,
            intensity: 0.5,
          }),
        )
      }
      bolts = bolts.filter((b) => drawBolt(ctx, b, now))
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
    }
  }, [])

  const boom = (event: React.MouseEvent, big = false) => {
    strikeRef.current(event.clientX, event.clientY, big)
    setFlash((n) => n + 1)
    surge.current = big ? 1 : 0.7
  }

  // Clicking the portrait or any empty spot calls lightning down onto it.
  const strikeHere = (event: React.MouseEvent) => {
    if (leaving || (event.target as Element).closest('a, button')) return
    ensureSound()
    zap(1)
    thunder(0.5)
    strikeRef.current(event.clientX, event.clientY, true)
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) setFlash((n) => n + 1)
    surge.current = 0.35
    feel('surprised', 900, 'happy')
  }

  /* ---------- steps ---------- */

  const start = (event: React.MouseEvent) => {
    unlockSpeech()
    ensureSound()
    zap(0.9)
    thunder(0.5)
    boom(event, true)
    feel('excited', 1500, 'curious')
    setStep('lang')
    window.setTimeout(() => say("Hi! I'm Zer0. Pick a language."), 350)
  }

  const chooseLang = (next: Lang, event: React.MouseEvent) => {
    unlockSpeech()
    ensureSound()
    zap(0.6)
    boom(event)
    setLang(next) // content (and the voice's language) switch right away
    initVoices(voiceTour.preferredVoices, voiceTour.lang)
    feel('excited', 1400, 'happy')
    setStep('mode')
    window.setTimeout(() => say(`${ui.gate.great} ${ui.gate.question}`), 300)
  }

  const startIntro = (event: React.MouseEvent) => {
    unlockSpeech()
    ensureSound()
    cancelSpeech()
    zap(1)
    thunder(0.7)
    boom(event, true)
    feel('love')
    withVoice.current = true
    window.setTimeout(() => setLeaving(true), 450)
  }

  const explore = (event: React.MouseEvent) => {
    ensureSound()
    whoosh(0.6)
    boom(event)
    feel('wink', 1600, 'happy')
    withVoice.current = false
    say(ui.gate.enjoy)
    window.setTimeout(() => setLeaving(true), 700)
  }

  const back = () => {
    whoosh(0.4)
    feel('curious')
    setStep('lang')
  }

  const Back = lang === 'ar' ? ArrowRight : ArrowLeft

  /* ---------- bubble text per step ---------- */

  const bubble =
    step === 'hello' ? (
      <>
        <Typed text="Hi! I'm Zer0, your guide to Hazem's portfolio." delay={700} className="block text-[15px] text-paper sm:text-base" />
        <Typed
          text="أهلًا! أنا زيرو، مرشدك في موقع حازم."
          delay={1900}
          className="mt-1.5 block font-['Cairo',sans-serif] text-[15px] text-paper/80 sm:text-base"
        />
      </>
    ) : step === 'lang' ? (
      <>
        <Typed text="Which language do you prefer?" className="block text-[15px] text-paper sm:text-base" />
        <Typed text="أي لغة تفضّل؟" delay={800} className="mt-1.5 block font-['Cairo',sans-serif] text-[15px] text-paper/80 sm:text-base" />
      </>
    ) : (
      <span dir={ui.dir} className="block">
        <Typed text={`${ui.gate.great} ${ui.gate.question}`} className="block text-[15px] text-paper sm:text-base" />
      </span>
    )

  return (
    <motion.div
      data-no-speak
      onClick={strikeHere}
      className="fixed inset-0 z-[120] flex flex-col overflow-y-auto overflow-x-hidden bg-ink"
      initial={{ y: 0 }}
      animate={leaving ? { y: '-100%' } : { y: 0 }}
      transition={{ duration: 0.95, ease: EASE }}
      onAnimationComplete={() => {
        if (!leaving) return
        onComplete()
        if (withVoice.current) window.setTimeout(startTour, 300)
      }}
      aria-label="Welcome"
    >
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(760px 460px at 50% 38%, rgba(59,201,255,0.18), transparent 62%), radial-gradient(520px 320px at 80% 78%, rgba(124,92,255,0.14), transparent 65%)',
        }}
      />
      <div className="pointer-events-none fixed inset-0 grid-bg opacity-[0.18] edge-fade-b" />
      <canvas ref={canvasRef} aria-hidden className="pointer-events-none fixed inset-0 h-full w-full" />
      <div className="pointer-events-none fixed inset-0">
        <LightningPortrait anchor={faceRef} surge={surge} />
      </div>
      <AnimatePresence>
        {flash ? (
          <motion.div
            key={flash}
            aria-hidden
            className="pointer-events-none fixed inset-0 bg-[#d8f4ff] mix-blend-screen"
            initial={{ opacity: 0.45 }}
            animate={{ opacity: 0 }}
            transition={{ duration: 0.5 }}
          />
        ) : null}
      </AnimatePresence>

      <div
        dir="ltr"
        className="relative mx-auto flex min-h-full w-full max-w-[1720px] flex-1 flex-col items-center justify-center px-5 py-6 text-center lg:flex-row lg:gap-6 lg:px-10"
      >
        {/* The lightning portrait is drawn over this box */}
        <div
          ref={faceRef}
          role="img"
          aria-label="Hazem Sharaf · حازم شرف"
          className={`aspect-square shrink-0 lg:w-[min(52vw,88svh)] ${step === 'mode' ? 'w-[min(94vw,33svh)]' : 'w-[min(94vw,42svh)]'}`}
        />
        <div dir={ui.dir} className="flex w-full max-w-2xl flex-col items-center lg:min-w-0 lg:flex-1">
        <p className="eyebrow flex items-center gap-2">
          <Zap size={12} className="electric-flicker fill-accent/40 text-accent" />
          Hazem Sharaf <span className="text-white/20">·</span>
          <span className="font-['Cairo',sans-serif]">حازم شرف</span>
        </p>

        {/* The host: Zer0, the site's guide, with a speech bubble */}
        <div dir="ltr" className="mt-4 flex w-full flex-row items-center justify-center gap-3 sm:mt-6 sm:gap-6">
          <div className="gate-in-drop flex shrink-0 flex-col items-center">
            <LightningFigure drive={drive} scale={figureScale} />
            <ZeroMark className="mt-3 text-base sm:text-2xl" withArabic />
          </div>

          <motion.div
            key={step}
            className={`glass relative max-w-sm rounded-2xl px-5 py-4 text-start shadow-card sm:min-w-[260px] ${step === 'hello' ? 'gate-in' : ''}`}
            style={step === 'hello' ? { animationDelay: '0.6s' } : undefined}
            initial={step === 'hello' ? false : { opacity: 0, scale: 0.9, x: -10 }}
            animate={{ opacity: 1, scale: 1, x: 0 }}
            transition={{ duration: 0.45, ease: EASE }}
          >
            <span
              aria-hidden
              className="absolute -left-2 top-1/2 h-4 w-4 -translate-y-1/2 rotate-45 border-b border-l border-[var(--edge)] bg-[rgba(16,19,27,0.85)]"
            />
            {bubble}
          </motion.div>
        </div>

        <div className="mt-6 w-full sm:mt-9">
          <AnimatePresence mode="wait">
            {step === 'hello' ? (
              <motion.div
                key="hello"
                className="gate-in"
                style={{ animationDelay: '1s' }}
                initial={false}
                exit={{ opacity: 0, y: -16, filter: 'blur(6px)' }}
                transition={{ duration: 0.4, ease: EASE }}
              >
                <button type="button" onClick={start} className="gate-start group">
                  <Zap size={20} className="fill-current transition-transform duration-300 group-hover:scale-125" />
                  <span>Start</span>
                  <span className="text-[#02121C]/40">·</span>
                  <span className="font-['Cairo',sans-serif]">ابدأ</span>
                </button>
                <p className="mono mt-4 text-[10px] uppercase tracking-[0.2em] text-muted/70">
                  Sound on for the best experience · <span className="font-['Cairo',sans-serif]">شغّل الصوت لأفضل تجربة</span>
                </p>
              </motion.div>
            ) : step === 'lang' ? (
              <motion.div
                key="lang"
                className="mx-auto grid max-w-xl gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -16, filter: 'blur(6px)' }}
                transition={{ duration: 0.45, ease: EASE }}
              >
                <button
                  type="button"
                  onClick={(e) => chooseLang('en', e)}
                  onMouseEnter={() => feel('happy')}
                  className="gate-btn group"
                  lang="en"
                >
                  <span className="gate-icon">EN</span>
                  <span className="text-start">
                    <span className="block font-display text-xl font-semibold text-paper">English</span>
                    <span className="block text-[13px] text-muted">Continue in English</span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={(e) => chooseLang('ar', e)}
                  onMouseEnter={() => feel('happy')}
                  className="gate-btn group"
                  lang="ar"
                  dir="rtl"
                >
                  <span className="gate-icon font-['Cairo',sans-serif]">ع</span>
                  <span className="text-start font-['Cairo',sans-serif]">
                    <span className="block text-xl font-bold text-paper">العربية</span>
                    <span className="block text-[13px] text-muted">المتابعة بالعربية</span>
                  </span>
                </button>
              </motion.div>
            ) : (
              <motion.div
                key="mode"
                dir={ui.dir}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -16 }}
                transition={{ duration: 0.45, ease: EASE }}
              >
                <div className="mx-auto grid max-w-2xl gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                  <button
                    type="button"
                    onClick={startIntro}
                    onMouseEnter={() => feel('excited')}
                    className="gate-btn gate-btn-primary group"
                  >
                    <span className="gate-icon !border-transparent !bg-[#02121C] !text-gold">
                      <Zap size={20} className="fill-current" />
                    </span>
                    <span className="text-start">
                      <span className="block font-display text-lg font-semibold text-[#02121C]">{ui.gate.intro}</span>
                      <span className="block text-[12.5px] leading-snug text-[#02121C]/75">{ui.gate.introSub}</span>
                    </span>
                  </button>
                  <button type="button" onClick={explore} onMouseEnter={() => feel('wink')} className="gate-btn group">
                    <span className="gate-icon">
                      <Compass size={20} />
                    </span>
                    <span className="text-start">
                      <span className="block font-display text-lg font-semibold text-paper">{ui.gate.explore}</span>
                      <span className="block text-[12.5px] leading-snug text-muted">{ui.gate.exploreSub}</span>
                    </span>
                  </button>
                </div>
                <NoVoiceHint className="mx-auto mt-5 max-w-xl" />
                <button
                  type="button"
                  onClick={back}
                  className="mono mt-6 inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.16em] text-muted transition hover:text-paper"
                >
                  <Back size={13} />
                  {ui.gate.back}
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        </div>
      </div>
    </motion.div>
  )
}
