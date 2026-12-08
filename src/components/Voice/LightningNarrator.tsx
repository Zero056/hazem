import { useCallback, useEffect, useRef, useState } from 'react'
import { Pause, Play, SkipForward, Square, Volume2, VolumeX, Zap } from 'lucide-react'
import { ui, voiceTour } from '../../data/portfolio'
import { scrollToSection } from '../../hooks/useLenis'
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
import {
  claim,
  emitPulse,
  flashMood,
  setContextMood,
  type Mood,
  onStoryPlaying,
  registerStopper,
  release,
  setAnchor,
  startTour,
  stopStory,
} from '../../lib/narration'
import { strike, type SpeakRequest } from '../Electric/ElectricLayer'
import LightningBuddy from './LightningBuddy'
import NoVoiceHint from './NoVoiceHint'
import ZeroMark from './ZeroMark'

type Status = 'idle' | 'playing' | 'paused'
type Mode = 'tour' | 'snippet'
type Caption = { label: string; sentences: string[] }

const segments = voiceTour.segments

/** How the character feels while presenting each section. */
const SECTION_MOOD: Record<string, Mood> = {
  projects: 'excited',
  systems: 'proud',
  about: 'happy',
  skills: 'proud',
  approach: 'curious',
  contact: 'love',
}
const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms))

/**
 * The voice behind the lightning character.
 *  - Tour: after the intro story, walks through the work section by section.
 *  - Snippet: reads whatever text or card the visitor clicks.
 * The character (LightningBuddy) flies beside whatever is being presented.
 */
export default function LightningNarrator({ ready }: { ready: boolean }) {
  const [status, setStatus] = useState<Status>('idle')
  const [mode, setMode] = useState<Mode>('tour')
  const [seg, setSeg] = useState(0)
  const [caption, setCaption] = useState<Caption>({ label: segments[0].label, sentences: [] })
  const [sent, setSent] = useState(0)
  const [word, setWord] = useState<[number, number] | null>(null)
  const [sound, setSound] = useState(isSoundEnabled())
  const [storyPlaying, setStoryPlaying] = useState(false)

  const runRef = useRef(0)
  const tourPosRef = useRef({ seg: 0, sent: 0 })
  const tourActiveRef = useRef(false)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const lastBoundaryRef = useRef(0)

  const supported = ttsSupported || segments.every((s) => s.audio)

  useEffect(() => initVoices(voiceTour.preferredVoices, voiceTour.lang), [])
  useEffect(() => onSoundChange(setSound), [])
  useEffect(() => onStoryPlaying(setStoryPlaying), [])

  // Keep the character's mouth moving even for voices with no word timings,
  // and follow the real loudness of recorded audio.
  useEffect(() => {
    if (status !== 'playing') return
    const samples = new Uint8Array(512)
    const id = window.setInterval(() => {
      const analyser = analyserRef.current
      if (analyser) {
        analyser.getByteTimeDomainData(samples)
        let sum = 0
        for (let i = 0; i < samples.length; i += 1) {
          const v = (samples[i] - 128) / 128
          sum += v * v
        }
        emitPulse(Math.min(1, Math.sqrt(sum / samples.length) * 4))
        return
      }
      if (performance.now() - lastBoundaryRef.current < 400 || !isSpeaking()) return
      if (Math.random() < 0.78) emitPulse(0.2 + Math.random() * 0.4)
      if (Math.random() < 0.06) crackle(0.15)
    }, 90)
    return () => window.clearInterval(id)
  }, [status])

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
            emitPulse(0.5 + Math.random() * 0.35)
            if (Math.random() < 0.18) crackle(0.18)
          },
        })
        if (alive() && k < sentences.length - 1) await wait(140)
      }
    },
    [],
  )

  /* ---------- tour ---------- */

  const announce = useCallback((section: string) => {
    scrollToSection(section)
    thunder(0.35)
    emitPulse(1)
    const heading = document.getElementById(`${section}-title`) ?? document.getElementById(section)
    setAnchor('narrator', heading)
    setContextMood('narrator', SECTION_MOOD[section] ?? 'happy')
    window.setTimeout(() => {
      const rect = heading?.getBoundingClientRect()
      if (rect && rect.bottom > 0 && rect.top < window.innerHeight) {
        strike(rect.left + Math.min(rect.width, 420) * (0.25 + Math.random() * 0.5), rect.top + 12)
      }
    }, 1100)
  }, [])

  const finishTour = useCallback(() => {
    stopHum()
    release('narrator')
    setAnchor('narrator', null)
    setContextMood('narrator', null)
    tourActiveRef.current = false
    tourPosRef.current = { seg: 0, sent: 0 }
    setStatus('idle')
    setSeg(0)
    setWord(null)
  }, [])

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
          await wait(1300)
        } else {
          setAnchor('narrator', document.getElementById(`${segment.section}-title`))
          await wait(150)
        }
        if (!alive()) return

        if (segment.audio) await playRecording(segment.audio)
        else
          await readLines(sentences, resuming ? fromSent : 0, alive, (k) => {
            tourPosRef.current = { seg: s, sent: k }
          })
        if (!alive()) return
        await wait(450)
      }

      if (!alive()) return
      thunder(0.3)
      finishTour()
      flashMood('love', 3000)
    },
    [announce, begin, finishTour, playRecording, readLines],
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
    async ({ text, label, el }: SpeakRequest) => {
      const alive = begin()
      const sentences = chunkText(text)
      setAnchor('narrator', el ?? null)
      setContextMood('narrator', 'curious')
      setMode('snippet')
      setStatus('playing')
      setCaption({ label, sentences })
      setSent(0)
      setWord(null)
      emitPulse(1)
      startHum()

      await wait(450) // let the character fly over first
      await readLines(sentences, 0, alive)
      if (!alive()) return

      stopHum()
      release('narrator')
      if (tourActiveRef.current) {
        restoreTourCaption()
        setStatus('paused')
      } else {
        await wait(1400)
        if (!alive()) return
        setAnchor('narrator', null)
        setContextMood('narrator', null)
        flashMood('happy', 1600)
        setStatus('idle')
      }
    },
    [begin, readLines, restoreTourCaption],
  )

  useEffect(() => {
    const onSpeak = (event: Event) => void playSnippet((event as CustomEvent<SpeakRequest>).detail)
    const onContinue = () => void playTour(0, 0)
    window.addEventListener('hazem:speak', onSpeak)
    window.addEventListener('hazem:tour-continue', onContinue)
    return () => {
      window.removeEventListener('hazem:speak', onSpeak)
      window.removeEventListener('hazem:tour-continue', onContinue)
    }
  }, [playSnippet, playTour])

  useEffect(() => () => halt(), [halt])

  /* ---------- controls ---------- */

  const pause = () => {
    halt()
    release('narrator')
    if (tourActiveRef.current) {
      restoreTourCaption()
      setStatus('paused')
    } else {
      setAnchor('narrator', null)
      setContextMood('narrator', null)
      setStatus('idle')
    }
  }

  const stop = () => {
    halt()
    finishTour()
    setMode('tour')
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
    else startTour() // the intro story introduces me first, then hands back here
  }

  const toggleSound = () => setSoundEnabled(!sound, { byUser: true })

  if (!supported) return null

  /* ---------- bubble ---------- */

  const iconBtn =
    'grid h-7 w-7 place-items-center rounded-full text-muted transition hover:bg-white/[0.06] hover:text-paper'

  const header =
    mode === 'snippet'
      ? caption.label
      : `${String(seg + 1).padStart(2, '0')}/${String(segments.length).padStart(2, '0')} · ${caption.label}`

  const bubble =
    status === 'idle' ? null : (
      <div>
        <div className="flex items-center justify-between gap-3">
          <p className="mono flex min-w-0 items-center gap-2 text-[10px] uppercase tracking-[0.18em] text-muted">
            <span
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                status === 'playing' ? 'bg-accent shadow-[0_0_10px_2px_rgba(59,201,255,0.7)]' : 'bg-muted/50'
              }`}
            />
            <span className="truncate">{header}</span>
          </p>
          <div className="flex shrink-0 items-center gap-0.5">
            <button type="button" onClick={toggleSound} className={iconBtn} aria-label={sound ? 'Mute sounds' : 'Turn on sounds'}>
              {sound ? <Volume2 size={14} /> : <VolumeX size={14} />}
            </button>
            <button type="button" onClick={toggle} className={iconBtn} aria-label={status === 'playing' ? 'Pause' : 'Resume tour'}>
              {status === 'playing' ? <Pause size={13} /> : <Play size={13} />}
            </button>
            {mode === 'tour' || tourActiveRef.current ? (
              <button type="button" onClick={next} className={iconBtn} aria-label="Next section">
                <SkipForward size={13} />
              </button>
            ) : null}
            <button type="button" onClick={stop} className={iconBtn} aria-label="Stop">
              <Square size={11} />
            </button>
          </div>
        </div>
        <p className="mt-2.5 max-h-[34vh] overflow-y-auto text-[14px] leading-relaxed text-muted/70" data-lenis-prevent>
          {caption.sentences.map((sentence, index) => {
            if (index !== sent || !word) {
              return (
                <span
                  key={index}
                  className={`transition-colors duration-500 ${index === sent ? 'text-paper' : index < sent ? 'text-muted' : ''}`}
                >
                  {sentence}{' '}
                </span>
              )
            }
            return (
              <span key={index} className="text-paper">
                {sentence.slice(0, word[0])}
                <span className="rounded-sm bg-accent/20 text-gold">{sentence.slice(word[0], word[1])}</span>
                {sentence.slice(word[1])}{' '}
              </span>
            )
          })}
        </p>
        <NoVoiceHint className="mt-3" />
      </div>
    )

  const invite = (
    <button type="button" onClick={toggle} className="block text-start" dir={ui.dir}>
      <span className="mono flex items-center gap-1.5 text-[10px] uppercase tracking-[0.2em] text-gold">
        <Zap size={11} className="fill-accent/50 text-accent" />{" "}
        {ui.buddy.hi.split('Zer0').flatMap((part, i, all) =>
          i < all.length - 1 ? [part, <ZeroMark key={i} className="ms-1 text-[12px]" />] : [part],
        )}
      </span>
      <span className="mt-1.5 block text-[14px] leading-snug text-paper">
        {ui.buddy.invite}
      </span>
      <span className="mt-1.5 block text-[12px] text-muted">{ui.buddy.invite2}</span>
    </button>
  )

  return (
    <LightningBuddy
      ready={ready}
      busy={status === 'playing' || storyPlaying}
      onClick={toggle}
      bubble={bubble}
      invite={invite}
      pauseLabel={ui.buddy.pauseAria}
      playLabel={ui.buddy.playAria}
    />
  )
}
