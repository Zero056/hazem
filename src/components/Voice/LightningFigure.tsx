import { useEffect, useId, useRef, useState } from 'react'
import { isTalking, onPulse, type Mood } from '../../lib/narration'
import { getVoiceLevel, isSpeaking, onSpokenWord } from '../../lib/voice'

/**
 * Zer0 — the portfolio's guide character.
 *
 * A chunky blue "Z" with an orange "0" interlocked through it: the Z's
 * diagonal passes in front of the 0, and the top of the 0 — Zer0's head —
 * sits in front of the Z. Big cartoon eyes, a wide talking smile, a blue hair
 * tuft, thin arms with white gloves, little legs in sneakers, and yellow
 * electricity crackling around it all the time.
 *
 * Everything is drawn as vector shapes and animated in one rAF loop:
 *  - lip-sync (follows a recorded voice's real sound, or each spoken word);
 *  - eyes that follow the pointer and blink, brows that act;
 *  - arms that wave, give a thumbs-up, cheer, point and gesture while talking;
 *  - legs that dangle and kick as it flies;
 *  - moods: happy, excited, proud, curious, love, surprised, sleepy, wink.
 */

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
const rad = (deg: number) => (deg * Math.PI) / 180

export const VIEW_W = 240
export const VIEW_H = 300

const INK = '#0B1E3A'
const Z_BLUE = '#FFD93B'
const Z_LIGHT = '#FFF3A6'
const Z_DEEP = '#C98F00'
const O_ORANGE = '#FFB21F'
const O_LIGHT = '#FFD77A'
const O_DEEP = '#D98200'
const LIMB = '#FFC82E'
const SPARK = '#C9F6FF'

/* ---- the Z (a chunky letter) ---- */
const Z_POINTS: [number, number][] = [
  [38, 34],
  [206, 34],
  [206, 72],
  [92, 212],
  [206, 212],
  [206, 250],
  [34, 250],
  [34, 212],
  [148, 72],
  [38, 72],
]
const Z_DIAGONAL: [number, number][] = [
  [148, 72],
  [206, 72],
  [92, 212],
  [34, 212],
]

/* ---- the 0 (thick on top, where the face is) ---- */
const O_OUT = { x: 122, y: 150, rx: 66, ry: 96 }
const O_IN = { x: 122, y: 174, rx: 30, ry: 50 }
const HEAD_CLIP_Y = 128 // above this line the 0 (the head) is in front of the Z

/* ---- face ---- */
const EYE_L = { x: 100, y: 90 }
const EYE_R = { x: 144, y: 90 }
const BROW_Y = 65
const MOUTH = { x: 122, y: 114 }

/* ---- limbs ---- */
const SHOULDER_L = { x: 60, y: 156 }
const SHOULDER_R = { x: 186, y: 146 }
const UPPER = 30
const FORE = 28
const HIP_L = { x: 102, y: 250 }
const HIP_R = { x: 146, y: 250 }
const THIGH = 16
const SHIN = 16

/* Points around the silhouette where electricity crackles. */
const CRACKLE_AT: [number, number][] = [
  [38, 34],
  [206, 34],
  [206, 250],
  [34, 250],
  [56, 150],
  [188, 140],
  [122, 54],
  [206, 72],
  [34, 212],
  [160, 230],
  [70, 90],
  [182, 200],
]

const poly = (pts: [number, number][]) => `M${pts.map(([x, y]) => `${x} ${y}`).join(' L')} Z`

function ellipsePath(e: { x: number; y: number; rx: number; ry: number }) {
  return `M${e.x - e.rx} ${e.y} a${e.rx} ${e.ry} 0 1 0 ${e.rx * 2} 0 a${e.rx} ${e.ry} 0 1 0 ${-e.rx * 2} 0 Z`
}
const RING = `${ellipsePath(O_OUT)} ${ellipsePath(O_IN)}`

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

function limb(origin: { x: number; y: number }, first: number, second: number, a: number, b: number) {
  const ex = origin.x + first * Math.cos(rad(a))
  const ey = origin.y + first * Math.sin(rad(a))
  const hx = ex + second * Math.cos(rad(b))
  const hy = ey + second * Math.sin(rad(b))
  return { d: `M${origin.x} ${origin.y} L${ex.toFixed(1)} ${ey.toFixed(1)} L${hx.toFixed(1)} ${hy.toFixed(1)}`, hx, hy }
}

type EyeKind = 'open' | 'wide' | 'happy' | 'heart' | 'closed' | 'star'
type MouthKind = 'smile' | 'grin' | 'o' | 'flat' | 'smirk'
type Pose = 'idle' | 'wave' | 'cheer' | 'thumbs' | 'point' | 'think' | 'heart' | 'surprised' | 'limp' | 'talk'

type Look = {
  eyes: [EyeKind, EyeKind]
  /** brow raise L/R (px), tilt L/R (deg) */
  brow: [number, number, number, number]
  mouth: MouthKind
  emote: string | null
  pose: Pose
}

const LOOKS: Record<Mood, Look> = {
  neutral: { eyes: ['open', 'open'], brow: [0, 0, 0, 0], mouth: 'grin', emote: null, pose: 'idle' },
  happy: { eyes: ['happy', 'happy'], brow: [2, 2, 0, 0], mouth: 'grin', emote: null, pose: 'wave' },
  excited: { eyes: ['star', 'star'], brow: [5, 5, 0, 0], mouth: 'grin', emote: '✦', pose: 'cheer' },
  proud: { eyes: ['open', 'open'], brow: [1, 1, 10, -10], mouth: 'smirk', emote: '✦', pose: 'thumbs' },
  curious: { eyes: ['open', 'open'], brow: [7, 0, -8, 0], mouth: 'o', emote: '?', pose: 'think' },
  love: { eyes: ['heart', 'heart'], brow: [3, 3, 0, 0], mouth: 'grin', emote: '♥', pose: 'heart' },
  surprised: { eyes: ['wide', 'wide'], brow: [8, 8, 0, 0], mouth: 'o', emote: '!', pose: 'surprised' },
  sleepy: { eyes: ['closed', 'closed'], brow: [-2, -2, 0, 0], mouth: 'flat', emote: 'z', pose: 'limp' },
  wink: { eyes: ['open', 'happy'], brow: [2, 0, 0, 0], mouth: 'grin', emote: null, pose: 'thumbs' },
}

/** [shoulder angle from straight down, elbow bend] in degrees, for left & right arms. */
function armPose(pose: Pose, t: number, e: number, pointDir: number): [number, number, number, number] {
  switch (pose) {
    case 'wave':
      return [20, 20, 150, 28 + 30 * Math.sin(t * 9)]
    case 'cheer':
      return [150 + 8 * Math.sin(t * 6), 15, 150 + 8 * Math.sin(t * 6 + 1), 15]
    case 'thumbs':
      return [20, 20, 55, 75]
    case 'point':
      return pointDir < 0 ? [92, 4, 25, 30] : [25, 30, 92, 4]
    case 'think':
      return [25, 90, 30, 130]
    case 'heart':
      return [40, -110, 40, -110]
    case 'surprised':
      return [75, 40, 75, 40]
    case 'limp':
      return [6, 4, 6, 4]
    case 'talk':
      return [
        30 + 14 * Math.sin(t * 2.3) + e * 12,
        60 + 30 * Math.sin(t * 3.1),
        34 + 16 * Math.sin(t * 1.9 + 1) + e * 14,
        70 + 28 * Math.sin(t * 2.7 + 2),
      ]
    default:
      return [20 + 3 * Math.sin(t * 1.3), 20, 20 + 3 * Math.sin(t * 1.3 + 1), 20]
  }
}

/** Mouth shapes: [openness, width]. */
const SHAPES: Record<string, [number, number]> = {
  A: [1, 1],
  E: [0.55, 1.2],
  I: [0.4, 1.15],
  O: [0.85, 0.65],
  U: [0.55, 0.55],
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

/** A wide open cartoon mouth: flat-ish top lip, round bottom. */
function talkMouth(open: number, width: number) {
  const { x, y } = MOUTH
  const w = 21 * width
  const top = y - 1 - open * 2
  const bottom = y + 4 + open * 17
  const dip = y + (bottom - y) * 1.3
  return `M${(x - w).toFixed(1)} ${y} Q${x} ${top.toFixed(1)} ${(x + w).toFixed(1)} ${y} C${(x + w * 0.9).toFixed(1)} ${dip.toFixed(1)} ${(x - w * 0.9).toFixed(1)} ${dip.toFixed(1)} ${(x - w).toFixed(1)} ${y} Z`
}

function restMouth(kind: MouthKind): { d: string; filled: boolean } {
  const { x, y } = MOUTH
  switch (kind) {
    case 'grin':
      return { d: talkMouth(0.55, 1.1), filled: true }
    case 'o':
      return { d: `M${x} ${y - 2} a7 9 0 1 0 0.01 0 Z`, filled: true }
    case 'flat':
      return { d: `M${x - 10} ${y + 4} Q${x} ${y + 7} ${x + 10} ${y + 4}`, filled: false }
    case 'smirk':
      return { d: `M${x - 16} ${y + 2} Q${x + 2} ${y + 12} ${x + 18} ${y - 4}`, filled: false }
    default:
      return { d: `M${x - 18} ${y} Q${x} ${y + 16} ${x + 18} ${y}`, filled: false }
  }
}

function star(cx: number, cy: number, r: number) {
  const pts: string[] = []
  for (let i = 0; i < 10; i += 1) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    const rr = i % 2 ? r * 0.45 : r
    pts.push(`${(cx + Math.cos(a) * rr).toFixed(1)},${(cy + Math.sin(a) * rr).toFixed(1)}`)
  }
  return pts.join(' ')
}

/** Big cartoon eyes: white, blue iris, pupil and glints. */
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
  if (kind === 'happy')
    return <path d={`M${cx - 13} ${cy + 5} Q${cx} ${cy - 13} ${cx + 13} ${cy + 5}`} stroke={INK} strokeWidth="5" strokeLinecap="round" fill="none" />
  if (kind === 'closed')
    return <path d={`M${cx - 13} ${cy + 2} Q${cx} ${cy + 11} ${cx + 13} ${cy + 2}`} stroke={INK} strokeWidth="4.6" strokeLinecap="round" fill="none" />
  if (kind === 'heart')
    return (
      <path
        className="buddy-heart"
        d={`M${cx} ${cy + 14} C${cx - 22} ${cy - 1} ${cx - 13} ${cy - 20} ${cx} ${cy - 8} C${cx + 13} ${cy - 20} ${cx + 22} ${cy - 1} ${cx} ${cy + 14} Z`}
        fill="#FF4F93"
        stroke={INK}
        strokeWidth="3"
        strokeLinejoin="round"
        style={{ transformOrigin: `${cx}px ${cy}px` }}
      />
    )
  if (kind === 'star')
    return (
      <polygon
        className="buddy-star"
        points={star(cx, cy, 17)}
        fill={SPARK}
        stroke={INK}
        strokeWidth="3"
        strokeLinejoin="round"
        style={{ transformOrigin: `${cx}px ${cy}px` }}
      />
    )
  const wide = kind === 'wide'
  return (
    <g ref={eyeRef}>
      <ellipse cx={cx} cy={cy} rx={wide ? 17 : 15} ry={wide ? 21 : 19} fill="#FFFFFF" stroke={INK} strokeWidth="3.6" />
      <g ref={pupilRef}>
        <circle cx={cx} cy={cy + 2} r={wide ? 7.5 : 9} fill="#1E9BE0" stroke={INK} strokeWidth="1.5" />
        <circle cx={cx} cy={cy + 2} r={wide ? 4 : 5} fill={INK} />
        <circle cx={cx + 3} cy={cy - 2} r="2.6" fill="#FFFFFF" />
        <circle cx={cx - 2.5} cy={cy + 5} r="1.2" fill="#FFFFFF" />
      </g>
    </g>
  )
}

/** A white cartoon glove, drawn around (0,0) pointing right; rotated by the arm. */
function Glove({ thumbsUp, gRef }: { thumbsUp?: boolean; gRef: React.Ref<SVGGElement> }) {
  return (
    <g ref={gRef}>
      {/* cuff */}
      <rect x="-14" y="-7" width="8" height="14" rx="3" fill="#FFFFFF" stroke={INK} strokeWidth="2.4" />
      {/* palm & fingers */}
      <path
        d="M-7 -9 Q2 -13 10 -9 Q16 -7 15 -2 Q17 2 13 4 Q15 8 10 9 Q4 13 -7 9 Z"
        fill="#FFFFFF"
        stroke={INK}
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path d="M8 -4 L12 -3 M8 2 L12 3" stroke={INK} strokeWidth="1.6" strokeLinecap="round" />
      {/* thumb */}
      {thumbsUp ? (
        <path d="M0 -9 Q-1 -20 5 -21 Q9 -21 8 -10" fill="#FFFFFF" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
      ) : (
        <path d="M-2 -9 Q2 -16 8 -12" fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
      )}
    </g>
  )
}

/** A sneaker, drawn around (0,0); mirrored for the left foot. */
function Sneaker({ sRef, flip }: { sRef: React.Ref<SVGGElement>; flip?: boolean }) {
  return (
    <g ref={sRef}>
      <g transform={flip ? 'scale(-1 1)' : undefined}>
        <path d="M-10 -8 Q-8 -14 0 -13 L6 -12 Q18 -8 20 0 L20 3 L-12 3 Q-14 -2 -10 -8 Z" fill="#3BC9FF" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
        <path d="M-6 -12 L4 -12 L2 -6 L-6 -6 Z" fill={O_ORANGE} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M-13 3 L21 3 Q22 8 16 8 L-10 8 Q-15 8 -13 3 Z" fill="#FFFFFF" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
        <path d="M2 -9 L10 -5 M4 -12 L12 -8" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
      </g>
    </g>
  )
}

/** Live inputs from whoever is moving the character around. */
export type FigureDrive = {
  mood: Mood
  /** horizontal velocity (px/frame): legs trail behind, the body leans */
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
  scale = 0.6,
  className = '',
}: {
  drive: React.MutableRefObject<FigureDrive>
  scale?: number
  className?: string
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const bodyRef = useRef<SVGGElement | null>(null)
  const headRef = useRef<SVGGElement | null>(null)
  const hairRef = useRef<SVGGElement | null>(null)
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
  const armL = useRef<SVGPathElement | null>(null)
  const armR = useRef<SVGPathElement | null>(null)
  const armLInk = useRef<SVGPathElement | null>(null)
  const armRInk = useRef<SVGPathElement | null>(null)
  const gloveL = useRef<SVGGElement | null>(null)
  const gloveR = useRef<SVGGElement | null>(null)
  const legL = useRef<SVGPathElement | null>(null)
  const legR = useRef<SVGPathElement | null>(null)
  const legLInk = useRef<SVGPathElement | null>(null)
  const legRInk = useRef<SVGPathElement | null>(null)
  const shoeL = useRef<SVGGElement | null>(null)
  const shoeR = useRef<SVGGElement | null>(null)
  const crackle = useRef<(SVGPathElement | null)[]>([])
  const sparkles = useRef<(SVGPathElement | null)[]>([])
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
      const item = { id, char, x: 58 + Math.random() * 28 }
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
      arms: [20, 20, 20, 20],
      shownMood: drive.current.mood,
      lean: 0,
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

      /* --- whole-body acting per mood --- */
      let hop = 0
      let rot = 0
      let sx = 1
      let sy = 1
      switch (m) {
        case 'happy':
          rot = Math.sin(t * 4) * 4
          hop = -Math.abs(Math.sin(t * 4)) * 6
          break
        case 'excited': {
          const h = Math.abs(Math.sin(t * 7))
          hop = -h * 14
          sy = 1 + (h < 0.15 ? -0.05 : 0.02)
          sx = 2 - sy
          break
        }
        case 'proud':
          rot = -4
          sy = 1.02
          break
        case 'curious':
          rot = -7 + Math.sin(t * 1.5) * 2
          break
        case 'love':
          hop = Math.sin(t * 2) * 4
          rot = Math.sin(t * 2) * 3
          break
        case 'surprised':
          hop = -10
          rot = Math.sin(t * 38) * 2.5
          sy = 1.04
          sx = 0.97
          break
        case 'sleepy':
          rot = 7
          sy = 0.97
          hop = Math.sin(t * 1.2) * 2
          break
        case 'wink':
          rot = 4
          break
        default:
          hop = Math.sin(t * 1.6) * 3
      }
      if (talking) {
        rot += Math.sin(t * 4.5) * 1.5
        hop -= st.open * 2
      }
      const leanTo = (d.pointing ? d.pointDir * 6 : 0) + clamp(d.vx, -12, 12) * 0.7
      st.lean += (leanTo - st.lean) * 0.08
      rot += st.lean
      bodyRef.current?.setAttribute(
        'transform',
        `translate(120 290) translate(0 ${(hop * r).toFixed(2)}) rotate(${(rot * r).toFixed(2)}) scale(${sx.toFixed(3)} ${sy.toFixed(3)}) translate(-120 -290)`,
      )
      const headTilt = (talking ? Math.sin(t * 3.2) * (2 + e * 3) : 0) + st.lookX * 0.8 + (m === 'curious' ? -6 : 0)
      headRef.current?.setAttribute('transform', `rotate(${(headTilt * r).toFixed(2)} 122 128)`)

      /* --- hair tuft sways --- */
      const tuft = (Math.sin(t * 2.6) * 6 - clamp(d.vx, -12, 12) * 1.2 + (m === 'surprised' ? -10 : 0) + (m === 'sleepy' ? 18 : 0)) * (r || 0.2)
      hairRef.current?.setAttribute('transform', `rotate(${tuft.toFixed(2)} 122 58)`)

      /* --- arms and gloves --- */
      let pose = look.pose
      if (talking) {
        if (d.pointing) pose = 'point'
        else if (pose !== 'heart' && pose !== 'cheer' && pose !== 'thumbs') pose = 'talk'
      }
      const want = armPose(pose, t, e, d.pointDir)
      for (let i = 0; i < 4; i += 1) st.arms[i] += (want[i] - st.arms[i]) * 0.14
      const [ls, lb, rs, rb] = st.arms
      const left = limb(SHOULDER_L, UPPER, FORE, 90 + ls, 90 + ls + lb)
      const right = limb(SHOULDER_R, UPPER, FORE, 90 - rs, 90 - rs - rb)
      armL.current?.setAttribute('d', left.d)
      armLInk.current?.setAttribute('d', left.d)
      armR.current?.setAttribute('d', right.d)
      armRInk.current?.setAttribute('d', right.d)
      const handAngleL = 90 + ls + lb + 180 // glove points along the forearm
      const handAngleR = 90 - rs - rb
      gloveL.current?.setAttribute('transform', `translate(${left.hx.toFixed(1)} ${left.hy.toFixed(1)}) rotate(${handAngleL.toFixed(1)}) scale(-1 1)`)
      gloveR.current?.setAttribute(
        'transform',
        `translate(${right.hx.toFixed(1)} ${right.hy.toFixed(1)}) rotate(${(pose === 'thumbs' ? -10 : handAngleR).toFixed(1)})`,
      )

      /* --- legs and sneakers --- */
      const legSway = clamp(d.vx * 1.6, -26, 26) + (r ? Math.sin(t * 1.6) * 3 : 0)
      const kick = r ? Math.sin(t * 9) * Math.min(d.speed * 1.6, 14) : 0
      const lLeg = limb(HIP_L, THIGH, SHIN, 96 + legSway - kick, 96 + legSway - kick + 6)
      const rLeg = limb(HIP_R, THIGH, SHIN, 84 + legSway + kick, 84 + legSway + kick + 6)
      legL.current?.setAttribute('d', lLeg.d)
      legLInk.current?.setAttribute('d', lLeg.d)
      legR.current?.setAttribute('d', rLeg.d)
      legRInk.current?.setAttribute('d', rLeg.d)
      shoeL.current?.setAttribute('transform', `translate(${(lLeg.hx - 4).toFixed(1)} ${(lLeg.hy + 2).toFixed(1)}) rotate(${(legSway * 0.3).toFixed(1)})`)
      shoeR.current?.setAttribute('transform', `translate(${(rLeg.hx + 4).toFixed(1)} ${(rLeg.hy + 2).toFixed(1)}) rotate(${(legSway * 0.3).toFixed(1)})`)

      /* --- electricity crackling around the edges --- */
      const power = clamp(e + st.open * 0.8 + (m === 'excited' || m === 'surprised' ? 0.5 : 0), 0, 1)
      if (now > st.nextArc) {
        st.nextArc = now + (r ? 90 + Math.random() * 80 - power * 30 : 600)
        crackle.current.forEach((el) => {
          if (!el) return
          if (!r || Math.random() > 0.45 + power * 0.45) {
            el.setAttribute('opacity', '0')
            return
          }
          const [ax, ay] = CRACKLE_AT[Math.floor(Math.random() * CRACKLE_AT.length)]
          const angle = Math.atan2(ay - 150, ax - 120) + (Math.random() - 0.5) * 1.4
          const len = 16 + Math.random() * 22 + power * 16
          el.setAttribute('d', jaggedLine(ax, ay, ax + Math.cos(angle) * len, ay + Math.sin(angle) * len, 5, 9))
          el.setAttribute('opacity', '1')
        })
      }

      sparkles.current.forEach((el, i) => {
        if (!el) return
        const a = t * (0.9 + i * 0.25) * (i % 2 ? -1 : 1) + i * 1.7
        const x = 120 + Math.cos(a) * (112 + (i % 3) * 6)
        const y = 150 + Math.sin(a) * (128 - (i % 3) * 8)
        el.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${((t * 80 + i * 40) % 360).toFixed(0)})`)
        el.setAttribute('opacity', reduced ? '0' : (0.35 + 0.65 * Math.abs(Math.sin(t * 4 + i)) * (0.5 + e)).toFixed(2))
      })

      const wrap = wrapRef.current
      if (wrap) wrap.style.filter = `drop-shadow(0 0 ${8 + e * 16}px rgba(255,214,59,${0.35 + e * 0.4}))`

      /* --- lip-sync --- */
      let openTo = 0
      let widthTo = 1
      const w = word.current
      if (voice) {
        openTo = clamp((voice.level - 0.012) * 7.5, 0, 1)
        widthTo = clamp(0.62 + voice.bright * 1.4, 0.55, 1.25)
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
        if (talking && st.open > 0.06) {
          const dm = talkMouth(st.open, st.width)
          mouth.setAttribute('d', dm)
          mouth.setAttribute('fill', '#5A1020')
          mouthClipRef.current?.setAttribute('d', dm)
          insideRef.current?.setAttribute('opacity', st.open > 0.25 ? '1' : '0')
          tongueRef.current?.setAttribute('cy', (MOUTH.y + 6 + st.open * 13).toFixed(1))
          tongueRef.current?.setAttribute('rx', (11 * st.width).toFixed(1))
        } else {
          const rest = restMouth(look.mouth)
          mouth.setAttribute('d', rest.d)
          mouth.setAttribute('fill', rest.filled ? '#5A1020' : 'none')
          mouthClipRef.current?.setAttribute('d', rest.filled ? rest.d : 'M0 0Z')
          insideRef.current?.setAttribute('opacity', rest.filled ? '1' : '0')
          tongueRef.current?.setAttribute('cy', String(MOUTH.y + 14))
          tongueRef.current?.setAttribute('rx', '11')
        }
      }

      /* --- eyes follow the pointer (or what's being presented) and blink --- */
      let lx = d.pointing ? d.pointDir * 4 : 0
      let ly = m === 'curious' ? -4 : 0
      if (pointer.x >= 0 && wrap && !d.pointing) {
        const rect = wrap.getBoundingClientRect()
        const dx = pointer.x - (rect.left + rect.width * 0.5)
        const dy = pointer.y - (rect.top + rect.height * 0.3)
        const len = Math.hypot(dx, dy) || 1
        const reach = Math.min(1, len / 220)
        lx = (dx / len) * 5 * reach
        ly += (dy / len) * 5 * reach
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
      browL.current?.setAttribute('transform', `translate(0 ${(-st.brow[0]).toFixed(2)}) rotate(${st.brow[2].toFixed(2)} ${EYE_L.x} ${BROW_Y})`)
      browR.current?.setAttribute('transform', `translate(0 ${(-st.brow[1]).toFixed(2)}) rotate(${st.brow[3].toFixed(2)} ${EYE_R.x} ${BROW_Y})`)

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
  const id = (name: string) => `${name}-${uid}`
  const limbInk = { fill: 'none', stroke: INK, strokeWidth: 12, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  const limbFill = { fill: 'none', stroke: LIMB, strokeWidth: 7, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }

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
          <clipPath id={id('head')}>
            <rect x="0" y="0" width={VIEW_W} height={HEAD_CLIP_Y} />
          </clipPath>
          <linearGradient id={id('z')} x1="0" y1="0" x2="0.4" y2="1">
            <stop offset="0%" stopColor={Z_LIGHT} />
            <stop offset="55%" stopColor={Z_BLUE} />
            <stop offset="100%" stopColor="#F2B705" />
          </linearGradient>
          <linearGradient id={id('o')} x1="0.2" y1="0" x2="0.6" y2="1">
            <stop offset="0%" stopColor={O_LIGHT} />
            <stop offset="55%" stopColor={O_ORANGE} />
            <stop offset="100%" stopColor={O_DEEP} />
          </linearGradient>
        </defs>

        {/* Ground shadow */}
        <ellipse cx="124" cy="294" rx="70" ry="7" fill="#000000" opacity="0.28" />

        {/* Sparkles around */}
        {Array.from({ length: 5 }, (_, i) => (
          <path
            key={i}
            ref={(el) => {
              sparkles.current[i] = el
            }}
            d="M0 -6 L1.6 -1.6 L6 0 L1.6 1.6 L0 6 L-1.6 1.6 L-6 0 L-1.6 -1.6 Z"
            fill={SPARK}
            opacity="0"
          />
        ))}

        <g ref={bodyRef}>
          {/* Legs and sneakers (behind the body) */}
          <path ref={legLInk} {...limbInk} />
          <path ref={legRInk} {...limbInk} />
          <path ref={legL} {...limbFill} />
          <path ref={legR} {...limbFill} />
          <Sneaker sRef={shoeL} flip />
          <Sneaker sRef={shoeR} />

          {/* Arms (behind the body) */}
          <path ref={armLInk} {...limbInk} />
          <path ref={armRInk} {...limbInk} />
          <path ref={armL} {...limbFill} />
          <path ref={armR} {...limbFill} />

          {/* The Z, with a 3D edge */}
          <path d={poly(Z_POINTS)} fill={Z_DEEP} stroke={INK} strokeWidth="4" strokeLinejoin="round" transform="translate(7 7)" />
          <path d={poly(Z_POINTS)} fill={`url(#${id('z')})`} stroke={INK} strokeWidth="4" strokeLinejoin="round" />
          <path d="M46 42 L196 42" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" opacity="0.65" />

          {/* The 0, interlocked: behind the Z's diagonal... */}
          <path d={RING} fill={`url(#${id('o')})`} fillRule="evenodd" stroke={INK} strokeWidth="4" />
          <path d="M70 170 Q66 120 92 82" stroke="#FFF1C9" strokeWidth="5" strokeLinecap="round" fill="none" opacity="0.8" />

          {/* ...the Z's diagonal in front of the 0... */}
          <path d={poly(Z_DIAGONAL)} fill={`url(#${id('z')})`} stroke={INK} strokeWidth="4" strokeLinejoin="round" />

          {/* ...and the top of the 0 (the head) in front of the Z */}
          <g ref={headRef}>
            <g clipPath={`url(#${id('head')})`}>
              <path d={RING} fill={`url(#${id('o')})`} fillRule="evenodd" stroke={INK} strokeWidth="4" />
              <path d="M84 96 Q90 72 112 62" stroke="#FFF1C9" strokeWidth="5" strokeLinecap="round" fill="none" opacity="0.85" />
            </g>

            {/* Hair made of lightning: three bolts sticking up */}
            <g ref={hairRef} className="zer0-hair">
              <path
                d="M92 66 L94 46 L88 47 L90 26 L100 46 L95 46 L100 64 Z"
                fill={SPARK}
                stroke={INK}
                strokeWidth="3"
                strokeLinejoin="round"
                transform="rotate(-18 96 64)"
              />
              <path
                d="M146 64 L151 46 L146 46 L156 26 L158 47 L152 47 L154 66 Z"
                fill={SPARK}
                stroke={INK}
                strokeWidth="3"
                strokeLinejoin="round"
                transform="rotate(18 150 64)"
              />
              <path
                d="M112 62 L124 30 L116 30 L134 -6 L130 22 L140 22 L128 62 Z"
                fill={SPARK}
                stroke={INK}
                strokeWidth="3.4"
                strokeLinejoin="round"
              />
              <path d="M124 26 L130 12" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" opacity="0.9" />
            </g>

            {/* Face */}
            <path ref={browL} d={`M${EYE_L.x - 12} ${BROW_Y + 3} Q${EYE_L.x} ${BROW_Y - 5} ${EYE_L.x + 12} ${BROW_Y + 3}`} stroke={INK} strokeWidth="4.4" strokeLinecap="round" fill="none" />
            <path ref={browR} d={`M${EYE_R.x - 12} ${BROW_Y + 3} Q${EYE_R.x} ${BROW_Y - 5} ${EYE_R.x + 12} ${BROW_Y + 3}`} stroke={INK} strokeWidth="4.4" strokeLinecap="round" fill="none" />
            <Eye kind={look.eyes[0]} cx={EYE_L.x} cy={EYE_L.y} eyeRef={eyeL} pupilRef={pupilL} />
            <Eye kind={look.eyes[1]} cx={EYE_R.x} cy={EYE_R.y} eyeRef={eyeR} pupilRef={pupilR} />

            <path
              ref={mouthRef}
              d={restMouth('grin').d}
              fill="#5A1020"
              stroke={INK}
              strokeWidth="3.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <g ref={insideRef} clipPath={`url(#${id('mouth')})`}>
              <rect x={MOUTH.x - 26} y={MOUTH.y - 6} width="52" height="8" rx="2" fill="#FFFFFF" />
              <ellipse ref={tongueRef} cx={MOUTH.x} cy={MOUTH.y + 14} rx="11" ry="7" fill="#FF6F8E" />
            </g>
          </g>

          {/* Gloves (in front) */}
          <Glove gRef={gloveL} />
          <Glove gRef={gloveR} thumbsUp={look.pose === 'thumbs'} />

          {/* Electricity crackling around the edges */}
          {Array.from({ length: 6 }, (_, i) => (
            <path
              key={i}
              ref={(el) => {
                crackle.current[i] = el
              }}
              d="M0 0"
              fill="none"
              stroke="#EAFBFF"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0"
              style={{ filter: 'drop-shadow(0 0 3px #3BC9FF) drop-shadow(0 0 7px #3BC9FF)' }}
            />
          ))}
        </g>
      </svg>
    </div>
  )
}
