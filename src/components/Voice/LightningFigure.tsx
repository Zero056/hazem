import { useEffect, useId, useRef, useState } from 'react'
import { isTalking, onPulse, type Mood } from '../../lib/narration'
import { getVoiceLevel, isSpeaking, onSpokenWord } from '../../lib/voice'

/**
 * Zer0 — Hazem's electric side: "Z0" written in one smooth stroke.
 *
 * The line draws a Z (top bar, diagonal, bottom bar), and the bottom bar flows
 * straight on into a round 0, like a signature. The face lives inside the 0:
 * two 0s for eyes and a Z for a mouth that talks. A bolt of lightning
 * crackles in the middle, between the Z and the 0. Current flows along the
 * stroke, sparks fly off the Z's free end, and a bolt rises from the 0.
 *
 * Lip-sync:
 *  - a recorded voice is followed by its real sound (loud opens the mouth,
 *    bright sounds widen it, dark ones round it);
 *  - a browser voice shapes the mouth syllable by syllable for each word;
 *  - captions without a voice get a natural talking rhythm.
 */

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

export const VIEW_W = 220
export const VIEW_H = 200

const INK = '#0B2236'
const FILL = '#5ED3FF'
const FACE = '#E6F9FF'
const SPARK = '#FFE14D'

/* ---- the stroke ---- */
const TOP_Y = 46
const BOTTOM_Y = 178
const O = { x: 146, rx: 50 } // the 0's centre x and half-width
const FREE_END = { x: 14, y: TOP_Y } // the Z's free top-left end
const STROKE = 22

/* The face lives inside the 0: two 0s for eyes, a Z for a mouth. */
const EYE_L = { x: 131, y: 96 }
const EYE_R = { x: 162, y: 96 }
const BROW_L_Y = 77
const BROW_R_Y = 77
const BROW_Y = 77
const MOUTH = { x: 147, y: 138 }

/** Lightning in the middle, between the Z and the 0. */
const MID_BOLT = 'M80 88 L71 108 L77 108 L70 128 L85 104 L79 104 L86 88 Z'

/** The bolt rising from the top of the 0. */
const TOP_BOLT = 'M158 52 L170 24 L163 24 L178 -4 L175 13 L183 13 L171 52 Z'

/** One continuous, smooth stroke: Z → its bottom bar flows into a round 0. */
function glyphPath(_j: number[], stretch: number) {
  const top = TOP_Y - stretch
  const bot = BOTTOM_Y + stretch
  const cy = (top + bot) / 2
  const ky = 0.552 * ((bot - top) / 2) // Bézier circle handles
  const kx = 0.552 * O.rx
  const left = O.x - O.rx
  const right = O.x + O.rx
  return (
    `M${FREE_END.x} ${top} L62 ${top} Q78 ${top} 70 ${top + 14} ` + // Z top bar, round corner
    `L26 ${bot - 14} Q20 ${bot} 36 ${bot} ` + // diagonal, round corner
    `L${O.x} ${bot} ` + // bottom bar running into the 0
    `C${O.x + kx} ${bot} ${right} ${cy + ky} ${right} ${cy} ` + // up the right side
    `C${right} ${cy - ky} ${O.x + kx} ${top} ${O.x} ${top} ` + // over the top
    `C${O.x - kx} ${top} ${left} ${cy - ky} ${left} ${cy} ` + // down the left side
    `C${left} ${cy + ky} ${O.x - kx} ${bot} ${O.x} ${bot}` // back to the bottom
  )
}

/** The inside of the 0, where the face lives. */
function counterPath(_j: number[], stretch: number) {
  const top = TOP_Y - stretch
  const bot = BOTTOM_Y + stretch
  const cy = (top + bot) / 2
  const ky = 0.552 * ((bot - top) / 2)
  const kx = 0.552 * O.rx
  const left = O.x - O.rx
  const right = O.x + O.rx
  return (
    `M${O.x} ${bot} C${O.x + kx} ${bot} ${right} ${cy + ky} ${right} ${cy} ` +
    `C${right} ${cy - ky} ${O.x + kx} ${top} ${O.x} ${top} ` +
    `C${O.x - kx} ${top} ${left} ${cy - ky} ${left} ${cy} ` +
    `C${left} ${cy + ky} ${O.x - kx} ${bot} ${O.x} ${bot} Z`
  )
}

/** A jagged lightning line between two points, fresh each call. */
function jaggedLine(ax: number, ay: number, bx: number, by: number, steps: number, chaos: number) {
  const len = Math.hypot(bx - ax, by - ay) || 1
  const nx = -(by - ay) / len
  const ny = (bx - ax) / len
  const pts: string[] = []
  for (let i = 0; i <= steps; i += 1) {
    const k = i / steps
    const kick = i === 0 || i === steps ? 0 : (Math.random() - 0.5) * chaos
    pts.push(`${(ax + (bx - ax) * k + nx * kick).toFixed(1)} ${(ay + (by - ay) * k + ny * kick).toFixed(1)}`)
  }
  return `M${pts.join(' L')}`
}

type EyeKind = 'open' | 'wide' | 'happy' | 'heart' | 'closed' | 'star'
type MouthKind = 'smile' | 'grin' | 'o' | 'flat' | 'smirk'

type Look = {
  eyes: [EyeKind, EyeKind]
  /** brow raise L/R (px), tilt L/R (deg) */
  brow: [number, number, number, number]
  mouth: MouthKind
  emote: string | null
}

const LOOKS: Record<Mood, Look> = {
  neutral: { eyes: ['open', 'open'], brow: [0, 0, 0, 0], mouth: 'smile', emote: null },
  happy: { eyes: ['happy', 'happy'], brow: [2, 2, 0, 0], mouth: 'grin', emote: null },
  excited: { eyes: ['star', 'star'], brow: [5, 5, 0, 0], mouth: 'grin', emote: '✦' },
  proud: { eyes: ['open', 'open'], brow: [1, 1, 10, -10], mouth: 'smirk', emote: '✦' },
  curious: { eyes: ['open', 'open'], brow: [7, 0, -8, 0], mouth: 'o', emote: '?' },
  love: { eyes: ['heart', 'heart'], brow: [3, 3, 0, 0], mouth: 'grin', emote: '♥' },
  surprised: { eyes: ['wide', 'wide'], brow: [8, 8, 0, 0], mouth: 'o', emote: '!' },
  sleepy: { eyes: ['closed', 'closed'], brow: [-2, -2, 0, 0], mouth: 'flat', emote: 'z' },
  wink: { eyes: ['open', 'happy'], brow: [2, 0, 0, 0], mouth: 'grin', emote: null },
}

/** Mouth shapes: [openness, width]. */
const SHAPES: Record<string, [number, number]> = {
  A: [1, 1],
  E: [0.55, 1.25],
  I: [0.4, 1.2],
  O: [0.85, 0.62],
  U: [0.55, 0.5],
}
const FALLBACK_ORDER = ['A', 'E', 'O', 'A', 'U', 'E', 'I', 'A', 'O']

/** Rough syllables of a word, each with the mouth shape of its vowel. */
function syllableShapes(word: string): string[] {
  const w = word.toLowerCase()
  if (/[؀-ۿ]/.test(w)) {
    const letters = w.replace(/[^؀-ۿ]/g, '')
    const count = Math.max(1, Math.round(letters.length / 2.3))
    return Array.from({ length: count }, (_, i) => {
      const ch = letters[Math.min(letters.length - 1, Math.round((i + 0.5) * (letters.length / count)))]
      return ch === 'و' ? 'U' : ch === 'ي' ? 'I' : ch === 'ا' || ch === 'آ' ? 'A' : i % 2 ? 'E' : 'A'
    })
  }
  const groups = w.replace(/[^a-z]/g, '').match(/[aeiouy]+/g) ?? ['a']
  const trimmed = groups.length > 1 && /e$/.test(w) ? groups.slice(0, -1) : groups
  return trimmed.map((g) => (g.includes('o') ? 'O' : g.includes('u') ? 'U' : g.includes('i') || g === 'y' ? 'I' : g.includes('e') ? 'E' : 'A'))
}

/** The mouth is a Z. `open` makes it taller, `width` wider. */
function zMouth(open: number, width: number, tilt = 0) {
  const { x, y } = MOUTH
  const w = 12 * width
  const h = 2.5 + open * 9
  return (
    `M${(x - w).toFixed(1)} ${(y - h + tilt).toFixed(1)} ` +
    `L${(x + w).toFixed(1)} ${(y - h - tilt).toFixed(1)} ` +
    `L${(x - w).toFixed(1)} ${(y + h + tilt).toFixed(1)} ` +
    `L${(x + w).toFixed(1)} ${(y + h - tilt).toFixed(1)}`
  )
}

function talkMouth(open: number, width: number) {
  return zMouth(open, width)
}

/** The Z mouth at rest, shaped by the mood. */
function restMouth(kind: MouthKind): { d: string; filled: boolean } {
  switch (kind) {
    case 'grin':
      return { d: zMouth(0.35, 1.3), filled: false }
    case 'o':
      return { d: zMouth(0.9, 0.6), filled: false }
    case 'flat':
      return { d: zMouth(-0.22, 0.8), filled: false }
    case 'smirk':
      return { d: zMouth(0.15, 1, 3), filled: false }
    default:
      return { d: zMouth(0.12, 1), filled: false }
  }
}

/**
 * Zer0's eyes are two 0s: inked rings with a pupil that looks around inside.
 * They blink by squashing and change with emotion: happy squints, a glowing
 * yellow 0 when excited, pink hearts when in love, big 0s when surprised,
 * closed lines when sleepy.
 */
function Eye({
  kind,
  cx,
  cy,
  eyeRef,
  pupilRef,
}: {
  kind: EyeKind
  cx: number
  cy: number
  eyeRef: React.Ref<SVGGElement>
  pupilRef: React.Ref<SVGGElement>
}) {
  if (kind === 'closed')
    return (
      <g ref={eyeRef}>
        <path d={`M${cx - 8} ${cy + 2} Q${cx} ${cy + 8} ${cx + 8} ${cy + 2}`} stroke={INK} strokeWidth="4.2" strokeLinecap="round" fill="none" />
      </g>
    )
  if (kind === 'happy')
    return (
      <g ref={eyeRef}>
        <path d={`M${cx - 8} ${cy + 4} Q${cx} ${cy - 9} ${cx + 8} ${cy + 4}`} stroke={INK} strokeWidth="4.4" strokeLinecap="round" fill="none" />
      </g>
    )
  if (kind === 'heart')
    return (
      <g ref={eyeRef}>
        <path
          className="buddy-heart"
          d={`M${cx} ${cy + 10} C${cx - 15} ${cy - 1} ${cx - 9} ${cy - 14} ${cx} ${cy - 6} C${cx + 9} ${cy - 14} ${cx + 15} ${cy - 1} ${cx} ${cy + 10} Z`}
          fill="#FF4F93"
          stroke={INK}
          strokeWidth="2.4"
          strokeLinejoin="round"
          style={{ transformOrigin: `${cx}px ${cy}px` }}
        />
      </g>
    )
  const wide = kind === 'wide'
  const glow = kind === 'star'
  const rx = wide ? 10 : 8
  const ry = wide ? 13.5 : 11
  return (
    <g ref={eyeRef} className={glow ? 'buddy-star' : undefined} style={{ transformOrigin: `${cx}px ${cy}px` }}>
      {/* the 0 */}
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={glow ? '#FFF6B0' : '#FFFFFF'} stroke={INK} strokeWidth="4.6" />
      {glow ? <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="none" stroke={SPARK} strokeWidth="2" /> : null}
      <g ref={pupilRef}>
        <ellipse cx={cx} cy={cy + 1} rx={wide ? 3.2 : 3.8} ry={wide ? 4.2 : 5} fill={INK} />
        <circle cx={cx + 1.4} cy={cy - 1.4} r="1.3" fill="#FFFFFF" />
      </g>
    </g>
  )
}

/** Live inputs from whoever is moving the character around. */
export type FigureDrive = {
  mood: Mood
  /** horizontal velocity (px/frame): the body leans, the top bolt trails */
  vx: number
  speed: number
  /** -1 = presenting something on the left, +1 = on the right */
  pointDir: number
  /** true right after arriving at something to present */
  pointing: boolean
}

export function newDrive(mood: Mood = 'neutral'): FigureDrive {
  return { mood, vx: 0, speed: 0, pointDir: -1, pointing: false }
}

export default function LightningFigure({
  drive,
  scale = 0.7,
  className = '',
}: {
  drive: React.MutableRefObject<FigureDrive>
  scale?: number
  className?: string
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const bodyRef = useRef<SVGGElement | null>(null)
  const counterRef = useRef<SVGPathElement | null>(null)
  const inkRef = useRef<SVGPathElement | null>(null)
  const fillRef = useRef<SVGPathElement | null>(null)
  const glossRef = useRef<SVGPathElement | null>(null)
  const currentRef = useRef<SVGPathElement | null>(null)
  const sparkRefs = useRef<(SVGPathElement | null)[]>([])
  const boltRef = useRef<SVGGElement | null>(null)
  const midBoltRef = useRef<SVGGElement | null>(null)
  const midGlowRef = useRef<SVGPathElement | null>(null)
  const mouthRef = useRef<SVGPathElement | null>(null)
  const mouthClipRef = useRef<SVGPathElement | null>(null)
  const insideRef = useRef<SVGGElement | null>(null)
  const tongueRef = useRef<SVGEllipseElement | null>(null)
  const pupilL = useRef<SVGGElement | null>(null)
  const pupilR = useRef<SVGGElement | null>(null)
  const eyeL = useRef<SVGGElement | null>(null)
  const eyeR = useRef<SVGGElement | null>(null)
  const browL = useRef<SVGPathElement | null>(null)
  const browR = useRef<SVGPathElement | null>(null)
  const orbit = useRef<(SVGPathElement | null)[]>([])
  const energy = useRef(0)
  const word = useRef<{ at: number; ms: number; shapes: string[] } | null>(null)
  const [mood, setMood] = useState<Mood>(drive.current.mood)
  const [emotes, setEmotes] = useState<{ id: number; char: string; x: number }[]>([])

  useEffect(() => onPulse((amount) => (energy.current = Math.min(1, energy.current + amount))), [])
  useEffect(
    () =>
      onSpokenWord(({ word: text, ms }) => {
        word.current = { at: performance.now(), ms: clamp(ms, 140, 900), shapes: syllableShapes(text) }
      }),
    [],
  )

  // Floating emotes while a mood calls for them.
  useEffect(() => {
    const char = LOOKS[mood].emote
    if (!char) return
    let id = Date.now()
    const timers: number[] = []
    const spawn = () => {
      id += 1
      const item = { id, char, x: 60 + Math.random() * 28 }
      setEmotes((list) => [...list.slice(-4), item])
      timers.push(window.setTimeout(() => setEmotes((list) => list.filter((e) => e.id !== item.id)), 1800))
    }
    spawn()
    const interval = window.setInterval(spawn, mood === 'sleepy' ? 1300 : 850)
    return () => {
      window.clearInterval(interval)
      timers.forEach((t) => window.clearTimeout(t))
    }
  }, [mood])

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const pointer = { x: -1, y: -1 }
    const jitter = Array.from({ length: 9 }, () => 0)
    const st = {
      smooth: 0,
      open: 0,
      width: 1,
      fallbackAt: 0,
      fallbackIndex: 0,
      lookX: 0,
      lookY: 0,
      blinkAt: performance.now() + 2000,
      blinkUntil: 0,
      brow: [0, 0, 0, 0],
      shownMood: drive.current.mood,
      lean: 0,
      nextBoil: 0,
      nextArc: 0,
    }
    let frame = 0

    const loop = (now: number) => {
      const t = now / 1000
      const d = drive.current
      const m = d.mood
      if (m !== st.shownMood) {
        st.shownMood = m
        setMood(m)
      }
      const look = LOOKS[m]
      const voice = getVoiceLevel()
      const talking = isTalking() || isSpeaking() || voice !== null
      st.smooth += (energy.current - st.smooth) * 0.25
      const e = st.smooth
      const r = reduced ? 0 : 1

      /* --- the glyph: a slightly wobbly hand-drawn line that breathes --- */
      if (now > st.nextBoil) {
        st.nextBoil = now + 130
        for (let i = 0; i < jitter.length; i += 1) jitter[i] = 0
      }
      const stretch = st.open * 2.5 + r * Math.sin(t * 2.1) * 1.2
      const glyph = glyphPath(jitter, stretch)
      inkRef.current?.setAttribute('d', glyph)
      fillRef.current?.setAttribute('d', glyph)
      glossRef.current?.setAttribute('d', glyph)
      currentRef.current?.setAttribute('d', glyph)
      counterRef.current?.setAttribute('d', counterPath(jitter, stretch))

      /* --- whole-body acting per mood --- */
      let hop = 0
      let rot = 0
      let sx = 1
      let sy = 1
      switch (m) {
        case 'happy':
          rot = Math.sin(t * 4) * 6
          hop = -Math.abs(Math.sin(t * 4)) * 5
          break
        case 'excited': {
          const h = Math.abs(Math.sin(t * 7))
          hop = -h * 13
          sy = 1 + (h < 0.15 ? -0.06 : 0.03)
          sx = 2 - sy
          break
        }
        case 'proud':
          rot = -5
          sy = 1.03
          break
        case 'curious':
          rot = -9 + Math.sin(t * 1.5) * 2
          break
        case 'love':
          hop = Math.sin(t * 2) * 4
          rot = Math.sin(t * 2) * 4
          break
        case 'surprised':
          hop = -9
          rot = Math.sin(t * 38) * 3
          sy = 1.05
          sx = 0.96
          break
        case 'sleepy':
          rot = 9
          sy = 0.96
          hop = Math.sin(t * 1.2) * 2
          break
        case 'wink':
          rot = 6
          break
        default:
          hop = Math.sin(t * 1.6) * 3
      }
      if (talking) {
        rot += Math.sin(t * 4.5) * 1.8
        hop -= st.open * 2
      }
      const leanTo = (d.pointing ? d.pointDir * 9 : 0) + clamp(d.vx, -12, 12) * 0.8
      st.lean += (leanTo - st.lean) * 0.08
      rot += st.lean
      bodyRef.current?.setAttribute(
        'transform',
        `translate(108 190) translate(0 ${(hop * r).toFixed(2)}) rotate(${(rot * r).toFixed(2)}) scale(${sx.toFixed(3)} ${sy.toFixed(3)}) translate(-108 -190)`,
      )

      /* --- lightning: the strokes glow with power, sparks fly off the free end --- */
      const power = clamp(e + st.open * 0.8 + (m === 'excited' || m === 'surprised' ? 0.5 : 0), 0, 1)
      fillRef.current?.setAttribute('stroke', talking && st.open > 0.5 ? '#8CE4FF' : FILL)
      // The middle bolt flickers, and flares with every loud syllable.
      const flare = 1 + power * 0.18 + (r ? Math.sin(t * 17) * 0.03 : 0)
      midBoltRef.current?.setAttribute('transform', `translate(78 108) scale(${flare.toFixed(3)}) rotate(${(r * Math.sin(t * 3) * 4).toFixed(2)}) translate(-78 -108)`)
      midBoltRef.current?.setAttribute('opacity', r && Math.random() < 0.04 ? '0.5' : '1')
      midGlowRef.current?.setAttribute('opacity', (0.35 + power * 0.6).toFixed(2))
      if (now > st.nextArc) {
        st.nextArc = now + (r ? 80 + Math.random() * 70 - power * 30 : 500)
        sparkRefs.current.forEach((el, i) => {
          if (!el) return
          if (!r || Math.random() > 0.45 + power * 0.5) {
            el.setAttribute('opacity', '0')
            return
          }
          const angle = Math.PI + (i - 1) * 0.55 + (Math.random() - 0.5) * 0.5
          const len = 12 + Math.random() * 14 + power * 12
          el.setAttribute(
            'd',
            jaggedLine(FREE_END.x - 6, FREE_END.y, FREE_END.x - 6 + Math.cos(angle) * len, FREE_END.y + Math.sin(angle) * len, 4, 7),
          )
          el.setAttribute('opacity', '1')
        })
      }

      let bolt = -clamp(d.vx, -14, 14) * 1.6 + Math.sin(t * 2) * 4
      let boltScale = 1
      if (m === 'excited') bolt += Math.sin(t * 22) * 12
      else if (m === 'surprised') {
        bolt = 0
        boltScale = 1.3
      } else if (m === 'sleepy') bolt = 50
      else if (m === 'curious') bolt = -16
      if (talking) bolt += Math.sin(t * 9) * 5 * (0.4 + st.open)
      boltRef.current?.setAttribute(
        'transform',
        `translate(168 50) rotate(${(bolt * (r || 0.3)).toFixed(2)}) scale(${(boltScale * (1 + (r ? Math.sin(t * 13) * 0.04 : 0))).toFixed(3)}) translate(-168 -50)`,
      )

      const wrap = wrapRef.current
      if (wrap) wrap.style.filter = `drop-shadow(0 0 ${10 + e * 16}px rgba(59,201,255,${0.5 + e * 0.4}))`

      /* --- lip-sync --- */
      let openTo = 0
      let widthTo = 1
      const w = word.current
      if (voice) {
        openTo = clamp((voice.level - 0.012) * 7.5, 0, 1)
        widthTo = clamp(0.58 + voice.bright * 1.5, 0.5, 1.3)
      } else if (w && now - w.at < w.ms) {
        const phase = ((now - w.at) / w.ms) * w.shapes.length
        const index = Math.min(w.shapes.length - 1, Math.floor(phase))
        const [o, wd] = SHAPES[w.shapes[index]] ?? SHAPES.A
        openTo = Math.pow(Math.sin((phase - index) * Math.PI), 0.7) * o
        widthTo = wd
      } else if (talking && (!w || now - w.at > 450)) {
        if (now > st.fallbackAt) {
          st.fallbackAt = now + 90 + Math.random() * 90
          st.fallbackIndex = (st.fallbackIndex + 1) % FALLBACK_ORDER.length
        }
        const [o, wd] = SHAPES[FALLBACK_ORDER[st.fallbackIndex]]
        openTo = o * (Math.random() < 0.18 ? 0.1 : 0.85)
        widthTo = wd
      }
      st.open += (openTo - st.open) * 0.5
      st.width += (widthTo - st.width) * 0.4

      const mouth = mouthRef.current
      if (mouth) {
        if (st.open > 0.06) {
          const dm = talkMouth(st.open, st.width)
          mouth.setAttribute('d', dm)
          mouth.setAttribute('fill', 'none')
          mouthClipRef.current?.setAttribute('d', dm)
          insideRef.current?.setAttribute('opacity', '0')
          tongueRef.current?.setAttribute('cy', (MOUTH.y + 4 + st.open * 11).toFixed(1))
          tongueRef.current?.setAttribute('rx', (7 * st.width).toFixed(1))
        } else {
          const rest = talking ? restMouth('flat') : restMouth(look.mouth)
          mouth.setAttribute('d', rest.d)
          mouth.setAttribute('fill', rest.filled ? INK : 'none')
          mouthClipRef.current?.setAttribute('d', rest.filled ? rest.d : 'M0 0Z')
          insideRef.current?.setAttribute('opacity', '0')
          tongueRef.current?.setAttribute('cy', String(MOUTH.y + 11))
          tongueRef.current?.setAttribute('rx', '7')
        }
      }

      /* --- eyes follow the pointer (or what's being presented) and blink --- */
      let lx = d.pointing ? d.pointDir * 2.6 : 0
      let ly = m === 'curious' ? -3 : 0
      if (pointer.x >= 0 && wrap && !d.pointing) {
        const rect = wrap.getBoundingClientRect()
        const dx = pointer.x - (rect.left + rect.width * 0.67)
        const dy = pointer.y - (rect.top + rect.height * 0.48)
        const len = Math.hypot(dx, dy) || 1
        const reach = Math.min(1, len / 220)
        lx = (dx / len) * 3.4 * reach
        ly += (dy / len) * 3.4 * reach
      }
      st.lookX += (lx - st.lookX) * 0.2
      st.lookY += (ly - st.lookY) * 0.2
      const pupil = `translate(${st.lookX.toFixed(2)} ${st.lookY.toFixed(2)})`
      pupilL.current?.setAttribute('transform', pupil)
      pupilR.current?.setAttribute('transform', pupil)

      if (now > st.blinkAt) {
        st.blinkUntil = now + 130
        st.blinkAt = now + 2000 + Math.random() * 3500
      }
      const lid = now < st.blinkUntil ? 0.1 : 1
      eyeL.current?.setAttribute('transform', `translate(${EYE_L.x} ${EYE_L.y}) scale(1 ${lid}) translate(${-EYE_L.x} ${-EYE_L.y})`)
      eyeR.current?.setAttribute('transform', `translate(${EYE_R.x} ${EYE_R.y}) scale(1 ${lid}) translate(${-EYE_R.x} ${-EYE_R.y})`)

      for (let i = 0; i < 4; i += 1) {
        const extra = i < 2 && talking ? st.open * 3 : 0
        st.brow[i] += (look.brow[i] + extra - st.brow[i]) * 0.18
      }
      browL.current?.setAttribute('transform', `translate(0 ${(-st.brow[0]).toFixed(2)}) rotate(${st.brow[2].toFixed(2)} ${EYE_L.x} ${BROW_L_Y})`)
      browR.current?.setAttribute('transform', `translate(0 ${(-st.brow[1]).toFixed(2)}) rotate(${st.brow[3].toFixed(2)} ${EYE_R.x} ${BROW_R_Y})`)

      /* --- little sparks orbiting --- */
      orbit.current.forEach((el, i) => {
        if (!el) return
        const a = t * (1.1 + i * 0.3) * (i % 2 ? -1 : 1) + i * 2.1
        const x = 108 + Math.cos(a) * (104 + i * 4)
        const y = 112 + Math.sin(a) * (84 - i * 6)
        el.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${((t * 90 + i * 40) % 360).toFixed(0)})`)
        el.setAttribute('opacity', reduced ? '0' : (0.3 + 0.7 * Math.abs(Math.sin(t * 5 + i)) * (0.5 + e)).toFixed(2))
      })

      energy.current *= 0.9
      frame = requestAnimationFrame(loop)
    }

    const onMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return
      pointer.x = event.clientX
      pointer.y = event.clientY
    }
    frame = requestAnimationFrame(loop)
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', onMove)
    }
  }, [drive])

  const look = LOOKS[mood]
  const zero = Array.from({ length: 9 }, () => 0)
  const initialGlyph = glyphPath(zero, 0)
  const initialCounter = counterPath(zero, 0)
  const id = (name: string) => `${name}-${uid}`

  return (
    <div ref={wrapRef} className={`relative ${className}`} style={{ width: VIEW_W * scale, height: VIEW_H * scale }}>
      <div aria-hidden className="pointer-events-none absolute inset-0">
        {emotes.map((item) => (
          <span
            key={item.id}
            className="buddy-emote"
            style={{ left: `${item.x}%`, color: item.char === '♥' ? '#FF4F93' : item.char === 'z' ? '#B8F3FF' : SPARK }}
          >
            {item.char}
          </span>
        ))}
      </div>

      <svg width={VIEW_W * scale} height={VIEW_H * scale} viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} aria-hidden overflow="visible">
        <defs>
          <clipPath id={id('mouth')}>
            <path ref={mouthClipRef} d="M0 0Z" />
          </clipPath>
          <radialGradient id={id('face')} cx="0.62" cy="0.45" r="0.7">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor={FACE} />
          </radialGradient>
        </defs>

        {/* Little four-point sparks orbiting */}
        {[0, 1, 2].map((i) => (
          <path
            key={i}
            ref={(el) => {
              orbit.current[i] = el
            }}
            d="M0 -5 L1.3 -1.3 L5 0 L1.3 1.3 L0 5 L-1.3 1.3 L-5 0 L-1.3 -1.3 Z"
            fill="#FFF6B0"
            stroke={INK}
            strokeWidth="1"
            opacity="0"
          />
        ))}

        <g ref={bodyRef}>
          {/* Sparks flying off the Z's free end */}
          {[0, 1, 2].map((i) => (
            <path
              key={i}
              ref={(el) => {
                sparkRefs.current[i] = el
              }}
              d="M0 0"
              fill="none"
              stroke="#FFF6B0"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0"
              style={{ filter: 'drop-shadow(0 0 3px #FFE14D)' }}
            />
          ))}

          {/* Bolt rising from the top of the 0 side */}
          <g ref={boltRef}>
            <path d={TOP_BOLT} fill={SPARK} stroke={INK} strokeWidth="3.2" strokeLinejoin="round" />
          </g>

          {/* The space inside, where the face lives */}
          <path ref={counterRef} d={initialCounter} fill={`url(#${id('face')})`} />

          {/* The glyph: half Z, half 0, drawn as one thick inked stroke */}
          <path ref={inkRef} d={initialGlyph} fill="none" stroke={INK} strokeWidth={STROKE + 8} strokeLinecap="round" strokeLinejoin="round" />
          <path ref={fillRef} d={initialGlyph} fill="none" stroke={FILL} strokeWidth={STROKE} strokeLinecap="round" strokeLinejoin="round" />
          <path
            ref={glossRef}
            d={initialGlyph}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.35"
            transform="translate(-2 -3)"
          />
          {/* Current flowing along the strokes */}
          <path
            ref={currentRef}
            d={initialGlyph}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2.4"
            strokeLinecap="round"
            pathLength={600}
            strokeDasharray="28 140 10 100"
            className="bolt-current"
          />

          {/* Lightning in the middle, where the Z meets the 0 */}
          <g ref={midBoltRef} style={{ transformOrigin: '78px 108px' }}>
            <path ref={midGlowRef} d={MID_BOLT} fill="#FFE14D" opacity="0.5" style={{ filter: 'blur(5px)' }} />
            <path d={MID_BOLT} fill={SPARK} stroke={INK} strokeWidth="2.6" strokeLinejoin="round" />
          </g>

          {/* Face inside the 0 */}
          <path ref={browL} d={`M${EYE_L.x - 9} ${BROW_L_Y + 2} Q${EYE_L.x} ${BROW_L_Y - 4} ${EYE_L.x + 9} ${BROW_L_Y + 2}`} stroke={INK} strokeWidth="3.6" strokeLinecap="round" fill="none" />
          <path ref={browR} d={`M${EYE_R.x - 9} ${BROW_R_Y + 2} Q${EYE_R.x} ${BROW_R_Y - 4} ${EYE_R.x + 9} ${BROW_R_Y + 2}`} stroke={INK} strokeWidth="3.6" strokeLinecap="round" fill="none" />

          <Eye kind={look.eyes[0]} cx={EYE_L.x} cy={EYE_L.y} eyeRef={eyeL} pupilRef={pupilL} />
          <Eye kind={look.eyes[1]} cx={EYE_R.x} cy={EYE_R.y} eyeRef={eyeR} pupilRef={pupilR} />


          {/* The mouth: a Z that stretches as Zer0 talks */}
          <path
            ref={mouthRef}
            d={restMouth('smile').d}
            fill="none"
            stroke={INK}
            strokeWidth="4.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <g ref={insideRef} clipPath={`url(#${id('mouth')})`} opacity="0">
            <rect x={MOUTH.x - 18} y={MOUTH.y - 6} width="36" height="7" rx="2" fill="#FFFFFF" />
            <ellipse ref={tongueRef} cx={MOUTH.x} cy={MOUTH.y + 11} rx="7" ry="5" fill="#FF6FA5" />
          </g>
        </g>
      </svg>
    </div>
  )
}
