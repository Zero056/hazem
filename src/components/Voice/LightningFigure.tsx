import { useEffect, useRef, useState } from 'react'
import { onPulse, type Mood } from '../../lib/narration'
import { isSpeaking } from '../../lib/voice'

/**
 * Hazem's lightning self — the character's body, face and emotions.
 * Self-animating: crackling hair, blinking eyes that follow the pointer,
 * lip-sync while any voice is speaking, arms that wave / point / cheer /
 * gesture, legs that swing, and floating emotes (♥ ✦ ? ! z).
 * Whoever places it on screen steers it through the `drive` object.
 */

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
const rad = (deg: number) => (deg * Math.PI) / 180

export const VIEW_W = 160
export const VIEW_H = 260
const HEAD = { x: 80, y: 72 }
const EYE_L = { x: 67, y: 75 }
const EYE_R = { x: 93, y: 75 }
const MOUTH = { x: 80, y: 93 }
const SHOULDER_L = { x: 54, y: 124 }
const SHOULDER_R = { x: 106, y: 124 }
const HIP_L = { x: 70, y: 178 }
const HIP_R = { x: 90, y: 178 }
const UPPER = 30
const FORE = 27
const THIGH = 31
const SHIN = 29

type EyeKind = 'open' | 'wide' | 'happy' | 'heart' | 'closed'
type MouthKind = 'smile' | 'grin' | 'o' | 'flat' | 'smirk'
type Pose = 'idle' | 'wave' | 'cheer' | 'point' | 'think' | 'heart' | 'surprised' | 'limp' | 'talk'

type MoodLook = {
  eyes: [EyeKind, EyeKind]
  /** brow raise L/R (px) and tilt L/R (deg) */
  brow: [number, number, number, number]
  mouth: MouthKind
  blush: number
  emote: string | null
  pose: Pose
}

const LOOKS: Record<Mood, MoodLook> = {
  neutral: { eyes: ['open', 'open'], brow: [0, 0, 0, 0], mouth: 'smile', blush: 0.3, emote: null, pose: 'idle' },
  happy: { eyes: ['happy', 'happy'], brow: [2, 2, 0, 0], mouth: 'grin', blush: 0.85, emote: null, pose: 'wave' },
  excited: { eyes: ['wide', 'wide'], brow: [5, 5, 0, 0], mouth: 'grin', blush: 0.7, emote: '✦', pose: 'cheer' },
  proud: { eyes: ['open', 'open'], brow: [1, 1, 9, -9], mouth: 'smirk', blush: 0.4, emote: '✦', pose: 'point' },
  curious: { eyes: ['open', 'open'], brow: [6, 0, -6, 0], mouth: 'o', blush: 0.3, emote: '?', pose: 'think' },
  love: { eyes: ['heart', 'heart'], brow: [3, 3, 0, 0], mouth: 'grin', blush: 1, emote: '♥', pose: 'heart' },
  surprised: { eyes: ['wide', 'wide'], brow: [7, 7, 0, 0], mouth: 'o', blush: 0.3, emote: '!', pose: 'surprised' },
  sleepy: { eyes: ['closed', 'closed'], brow: [-2, -2, 0, 0], mouth: 'flat', blush: 0.2, emote: 'z', pose: 'limp' },
  wink: { eyes: ['open', 'happy'], brow: [2, 0, 0, 0], mouth: 'grin', blush: 0.6, emote: null, pose: 'wave' },
}

/** [shoulder angle from straight down, elbow bend] in degrees, for left & right arms. */
function armPose(pose: Pose, t: number, e: number, pointDir: number): [number, number, number, number] {
  switch (pose) {
    case 'wave':
      return [18, 18, 150, 28 + 30 * Math.sin(t * 9)]
    case 'cheer':
      return [155 + 8 * Math.sin(t * 6), 15, 155 + 8 * Math.sin(t * 6 + 1), 15]
    case 'point':
      return pointDir < 0 ? [92, 4, 22, 30] : [22, 30, 92, 4]
    case 'think':
      return [25, 95, 15, -150]
    case 'heart':
      return [30, -120, 30, -120]
    case 'surprised':
      return [70, 40, 70, 40]
    case 'limp':
      return [6, 4, 6, 4]
    case 'talk':
      return [
        28 + 14 * Math.sin(t * 2.3) + e * 12,
        60 + 30 * Math.sin(t * 3.1),
        32 + 16 * Math.sin(t * 1.9 + 1) + e * 14,
        70 + 28 * Math.sin(t * 2.7 + 2),
      ]
    default:
      return [18 + 3 * Math.sin(t * 1.3), 18, 18 + 3 * Math.sin(t * 1.3 + 1), 18]
  }
}

function limb(origin: { x: number; y: number }, first: number, second: number, a: number, b: number) {
  const ex = origin.x + first * Math.cos(rad(a))
  const ey = origin.y + first * Math.sin(rad(a))
  const hx = ex + second * Math.cos(rad(b))
  const hy = ey + second * Math.sin(rad(b))
  return { d: `M${origin.x} ${origin.y} L${ex.toFixed(1)} ${ey.toFixed(1)} L${hx.toFixed(1)} ${hy.toFixed(1)}`, hx, hy }
}

function mouthShape(kind: MouthKind | 'talk', open: number, width: number): { d: string; filled: boolean } {
  const { x, y } = MOUTH
  switch (kind) {
    case 'talk': {
      const w = 9 * width
      const bottom = y + 2 + open * 9
      const dip = y + (bottom - y) * 1.3
      return {
        d: `M${x - w} ${y} Q${x} ${y - 1.5 - open * 2} ${x + w} ${y} C${x + w * 0.85} ${dip} ${x - w * 0.85} ${dip} ${x - w} ${y} Z`,
        filled: true,
      }
    }
    case 'grin':
      return { d: `M${x - 11} ${y - 1} Q${x} ${y + 1} ${x + 11} ${y - 1} Q${x + 9} ${y + 11} ${x} ${y + 11} Q${x - 9} ${y + 11} ${x - 11} ${y - 1} Z`, filled: true }
    case 'o':
      return { d: `M${x} ${y - 1} a4.5 5.5 0 1 0 0.01 0 Z`, filled: true }
    case 'flat':
      return { d: `M${x - 6} ${y + 2} L${x + 6} ${y + 2}`, filled: false }
    case 'smirk':
      return { d: `M${x - 9} ${y + 1} Q${x + 2} ${y + 6} ${x + 11} ${y - 3}`, filled: false }
    default:
      return { d: `M${x - 9} ${y} Q${x} ${y + 7} ${x + 9} ${y}`, filled: false }
  }
}

function hairPoints(jitter: number) {
  const pts: string[] = []
  const spikes = 9
  for (let i = 0; i <= spikes * 2; i += 1) {
    const a = rad(195 + (150 * i) / (spikes * 2))
    const tip = i % 2 === 1
    const r = (tip ? 50 + (i % 4 === 1 ? 6 : 0) : 31) + (tip ? (Math.random() - 0.5) * jitter : 0)
    pts.push(`${(HEAD.x + Math.cos(a) * r).toFixed(1)},${(HEAD.y + 2 + Math.sin(a) * r).toFixed(1)}`)
  }
  return pts.join(' ')
}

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
    return <path d={`M${cx - 7} ${cy + 2} Q${cx} ${cy - 7} ${cx + 7} ${cy + 2}`} stroke="#06223A" strokeWidth="3.2" strokeLinecap="round" fill="none" />
  if (kind === 'closed')
    return <path d={`M${cx - 7} ${cy + 1} Q${cx} ${cy + 5} ${cx + 7} ${cy + 1}`} stroke="#06223A" strokeWidth="2.8" strokeLinecap="round" fill="none" />
  if (kind === 'heart')
    return (
      <path
        className="buddy-heart"
        d={`M${cx} ${cy + 7} C${cx - 11} ${cy - 1} ${cx - 7} ${cy - 10} ${cx} ${cy - 4} C${cx + 7} ${cy - 10} ${cx + 11} ${cy - 1} ${cx} ${cy + 7} Z`}
        fill="#FF5C9A"
        stroke="#06223A"
        strokeWidth="1.2"
        style={{ transformOrigin: `${cx}px ${cy}px` }}
      />
    )
  const wide = kind === 'wide'
  return (
    <g ref={eyeRef}>
      <ellipse cx={cx} cy={cy} rx={wide ? 9 : 7.8} ry={wide ? 10.5 : 9.2} fill="#FFFFFF" stroke="#06223A" strokeWidth="1.4" />
      <g ref={pupilRef}>
        <circle cx={cx} cy={cy + 1} r={wide ? 3.8 : 4.6} fill="#06223A" />
        <circle cx={cx + 1.6} cy={cy - 1.2} r="1.6" fill="#FFFFFF" />
        {wide ? <circle cx={cx - 1.4} cy={cy + 2.4} r="0.9" fill="#FFFFFF" /> : null}
      </g>
    </g>
  )
}

/** Live inputs from whoever is moving the character around. */
export type FigureDrive = {
  mood: Mood
  /** horizontal velocity (px/frame) — legs trail behind, body leans */
  vx: number
  speed: number
  /** -1 points left, +1 points right */
  pointDir: number
  /** true right after arriving at something to present */
  pointing: boolean
}

export function newDrive(mood: Mood = 'neutral'): FigureDrive {
  return { mood, vx: 0, speed: 0, pointDir: -1, pointing: false }
}

export default function LightningFigure({
  drive,
  scale = 0.66,
  className = '',
}: {
  drive: React.MutableRefObject<FigureDrive>
  scale?: number
  className?: string
}) {
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const bodyRef = useRef<SVGGElement | null>(null)
  const headRef = useRef<SVGGElement | null>(null)
  const hairRef = useRef<SVGPolygonElement | null>(null)
  const torsoRef = useRef<SVGGElement | null>(null)
  const mouthRef = useRef<SVGPathElement | null>(null)
  const pupilL = useRef<SVGGElement | null>(null)
  const pupilR = useRef<SVGGElement | null>(null)
  const eyeL = useRef<SVGGElement | null>(null)
  const eyeR = useRef<SVGGElement | null>(null)
  const browL = useRef<SVGPathElement | null>(null)
  const browR = useRef<SVGPathElement | null>(null)
  const cheeks = useRef<SVGGElement | null>(null)
  const armL = useRef<SVGPathElement | null>(null)
  const armR = useRef<SVGPathElement | null>(null)
  const handL = useRef<SVGCircleElement | null>(null)
  const handR = useRef<SVGCircleElement | null>(null)
  const legL = useRef<SVGPathElement | null>(null)
  const legR = useRef<SVGPathElement | null>(null)
  const footL = useRef<SVGEllipseElement | null>(null)
  const footR = useRef<SVGEllipseElement | null>(null)
  const energy = useRef(0)
  const lastPulse = useRef(0)
  const [mood, setMood] = useState<Mood>(drive.current.mood)
  const [emotes, setEmotes] = useState<{ id: number; char: string; x: number }[]>([])

  useEffect(
    () =>
      onPulse((amount) => {
        energy.current = Math.min(1, energy.current + amount)
        lastPulse.current = performance.now()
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
      const item = { id, char, x: 52 + Math.random() * 30 }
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
      mouth: 0,
      mouthW: 1,
      nextViseme: 0,
      lookX: 0,
      lookY: 0,
      blinkAt: performance.now() + 2200,
      blinkUntil: 0,
      arms: [18, 18, 18, 18] as number[],
      brow: [0, 0, 0, 0] as number[],
      blush: 0.3,
      nextHair: 0,
      shownMood: drive.current.mood,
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

      // Voices without word timings still move the mouth.
      if (isSpeaking() && now - lastPulse.current > 300 && Math.random() < 0.3) {
        energy.current = Math.min(1, energy.current + 0.2 + Math.random() * 0.4)
      }
      const talking = isSpeaking() || energy.current > 0.14
      st.smooth += (energy.current - st.smooth) * 0.28
      const e = st.smooth

      const wrap = wrapRef.current
      if (wrap) wrap.style.filter = `drop-shadow(0 0 ${10 + e * 20}px rgba(59,201,255,${0.5 + e * 0.45}))`

      const bob = reduced ? 0 : Math.sin(now / (m === 'sleepy' ? 1100 : 620)) * 5
      bodyRef.current?.setAttribute('transform', `translate(0 ${bob.toFixed(2)})`)

      const headTilt =
        (talking ? Math.sin(t * 3.2) * (3 + e * 5) : 0) + st.lookX * 1.4 + (m === 'curious' ? -8 : 0) + (m === 'sleepy' ? 10 : 0)
      headRef.current?.setAttribute('transform', `rotate(${headTilt.toFixed(2)} 80 108)`)
      torsoRef.current?.setAttribute('transform', `translate(0 ${(Math.sin(t * 2) * 1.2).toFixed(2)})`)

      if (now > st.nextHair && hairRef.current) {
        st.nextHair = now + (talking ? 60 : 110)
        hairRef.current.setAttribute('points', hairPoints(reduced ? 0 : 5 + e * 10))
      }

      let pose = look.pose
      if (talking) {
        if (d.pointing) pose = 'point'
        else if (pose !== 'heart' && pose !== 'cheer') pose = 'talk'
      }
      const want = armPose(pose, t, e, d.pointDir)
      for (let i = 0; i < 4; i += 1) st.arms[i] += (want[i] - st.arms[i]) * 0.14
      const [ls, lb, rs, rb] = st.arms
      const left = limb(SHOULDER_L, UPPER, FORE, 90 + ls, 90 + ls + lb)
      const right = limb(SHOULDER_R, UPPER, FORE, 90 - rs, 90 - rs - rb)
      armL.current?.setAttribute('d', left.d)
      armR.current?.setAttribute('d', right.d)
      handL.current?.setAttribute('cx', left.hx.toFixed(1))
      handL.current?.setAttribute('cy', left.hy.toFixed(1))
      handR.current?.setAttribute('cx', right.hx.toFixed(1))
      handR.current?.setAttribute('cy', right.hy.toFixed(1))

      const legSway = clamp(d.vx * 1.8, -28, 28) + (reduced ? 0 : Math.sin(t * 1.6) * 3)
      const kick = reduced ? 0 : Math.sin(t * 9) * Math.min(d.speed * 1.6, 14)
      const knee = 8 + Math.min(d.speed, 10) * 1.5
      const lLeg = limb(HIP_L, THIGH, SHIN, 96 + legSway - kick, 96 + legSway - kick + knee)
      const rLeg = limb(HIP_R, THIGH, SHIN, 84 + legSway + kick, 84 + legSway + kick + knee)
      legL.current?.setAttribute('d', lLeg.d)
      legR.current?.setAttribute('d', rLeg.d)
      footL.current?.setAttribute('cx', (lLeg.hx - 3).toFixed(1))
      footL.current?.setAttribute('cy', (lLeg.hy + 2).toFixed(1))
      footR.current?.setAttribute('cx', (rLeg.hx + 3).toFixed(1))
      footR.current?.setAttribute('cy', (rLeg.hy + 2).toFixed(1))

      if (talking && now > st.nextViseme) {
        st.nextViseme = now + 70 + Math.random() * 60
        st.mouthW = 0.75 + Math.random() * 0.45
      }
      const openTo = talking ? clamp(0.25 + e * 0.9 * (0.55 + Math.random() * 0.45), 0, 1) : 0
      st.mouth += (openTo - st.mouth) * 0.35
      const shape = talking || st.mouth > 0.08 ? mouthShape('talk', st.mouth, st.mouthW) : mouthShape(look.mouth, 0, 1)
      if (mouthRef.current) {
        mouthRef.current.setAttribute('d', shape.d)
        mouthRef.current.setAttribute('fill', shape.filled ? '#06223A' : 'none')
      }

      let lx = 0
      let ly = m === 'curious' ? -2.5 : 0
      if (pointer.x >= 0 && wrap) {
        const r = wrap.getBoundingClientRect()
        const dx = pointer.x - (r.left + r.width / 2)
        const dy = pointer.y - (r.top + r.height * 0.3)
        const len = Math.hypot(dx, dy) || 1
        const reach = Math.min(1, len / 220)
        lx = (dx / len) * 3.2 * reach
        ly += (dy / len) * 3.2 * reach
      }
      st.lookX += (lx - st.lookX) * 0.2
      st.lookY += (ly - st.lookY) * 0.2
      const pupil = `translate(${st.lookX.toFixed(2)} ${st.lookY.toFixed(2)})`
      pupilL.current?.setAttribute('transform', pupil)
      pupilR.current?.setAttribute('transform', pupil)

      if (now > st.blinkAt) {
        st.blinkUntil = now + 130
        st.blinkAt = now + 2200 + Math.random() * 3800
      }
      const lid = now < st.blinkUntil ? 0.12 : 1
      eyeL.current?.setAttribute('transform', `translate(${EYE_L.x} ${EYE_L.y}) scale(1 ${lid}) translate(${-EYE_L.x} ${-EYE_L.y})`)
      eyeR.current?.setAttribute('transform', `translate(${EYE_R.x} ${EYE_R.y}) scale(1 ${lid}) translate(${-EYE_R.x} ${-EYE_R.y})`)

      for (let i = 0; i < 4; i += 1) st.brow[i] += (look.brow[i] + (i < 2 ? e * 3 : 0) - st.brow[i]) * 0.18
      browL.current?.setAttribute('transform', `translate(0 ${(-st.brow[0]).toFixed(2)}) rotate(${st.brow[2].toFixed(2)} 67 61)`)
      browR.current?.setAttribute('transform', `translate(0 ${(-st.brow[1]).toFixed(2)}) rotate(${st.brow[3].toFixed(2)} 93 61)`)
      st.blush += (look.blush + e * 0.2 - st.blush) * 0.1
      cheeks.current?.setAttribute('opacity', st.blush.toFixed(2))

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
  const limbStroke = {
    stroke: 'url(#buddy-limb)',
    strokeWidth: 10,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    fill: 'none',
  }

  return (
    <div ref={wrapRef} className={`relative ${className}`} style={{ width: VIEW_W * scale, height: VIEW_H * scale }}>
      <div aria-hidden className="pointer-events-none absolute inset-0">
        {emotes.map((item) => (
          <span
            key={item.id}
            className="buddy-emote"
            style={{ left: `${item.x}%`, color: item.char === '♥' ? '#FF5C9A' : item.char === 'z' ? '#B8F3FF' : '#EAFBFF' }}
          >
            {item.char}
          </span>
        ))}
      </div>

      <svg width={VIEW_W * scale} height={VIEW_H * scale} viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} aria-hidden overflow="visible">
        <defs>
          <linearGradient id="buddy-skin" x1="0.2" y1="0" x2="0.8" y2="1">
            <stop offset="0%" stopColor="#F4FDFF" />
            <stop offset="55%" stopColor="#A6E9FF" />
            <stop offset="100%" stopColor="#5BD0FF" />
          </linearGradient>
          <linearGradient id="buddy-suit" x1="0" y1="0" x2="0.6" y2="1">
            <stop offset="0%" stopColor="#3BC9FF" />
            <stop offset="100%" stopColor="#7C5CFF" />
          </linearGradient>
          <linearGradient id="buddy-limb" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#8FE2FF" />
            <stop offset="100%" stopColor="#4FB8FF" />
          </linearGradient>
          <linearGradient id="buddy-hair" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="60%" stopColor="#B8F3FF" />
            <stop offset="100%" stopColor="#3BC9FF" />
          </linearGradient>
        </defs>

        <g ref={bodyRef}>
          {/* Legs */}
          <path ref={legL} {...limbStroke} stroke="url(#buddy-suit)" strokeWidth={11} />
          <path ref={legR} {...limbStroke} stroke="url(#buddy-suit)" strokeWidth={11} />
          <ellipse ref={footL} rx="8" ry="4.5" fill="#EAFBFF" stroke="#7C5CFF" strokeWidth="1.5" />
          <ellipse ref={footR} rx="8" ry="4.5" fill="#EAFBFF" stroke="#7C5CFF" strokeWidth="1.5" />

          {/* Torso with the lightning emblem */}
          <g ref={torsoRef}>
            <path
              d="M52 117 Q80 108 108 117 L102 178 Q80 187 58 178 Z"
              fill="url(#buddy-suit)"
              stroke="#BFF1FF"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <path
              d="M85 128 L72 150 H81 L76 168 L91 142 H82 Z"
              fill="#FFF7C2"
              stroke="#FFFFFF"
              strokeWidth="1"
              strokeLinejoin="round"
              className="electric-flicker"
            />
          </g>

          {/* Arms */}
          <path ref={armL} {...limbStroke} />
          <path ref={armR} {...limbStroke} />
          <circle ref={handL} r="6.5" fill="#EAFBFF" stroke="#8FE2FF" strokeWidth="1.5" />
          <circle ref={handR} r="6.5" fill="#EAFBFF" stroke="#8FE2FF" strokeWidth="1.5" />

          {/* Head */}
          <g ref={headRef}>
            <rect x="73" y="100" width="14" height="14" rx="5" fill="#8FE2FF" />
            <polygon
              ref={hairRef}
              points={hairPoints(0)}
              fill="url(#buddy-hair)"
              stroke="#EAFBFF"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <ellipse cx={HEAD.x} cy={HEAD.y} rx="33" ry="35" fill="url(#buddy-skin)" stroke="#BFF1FF" strokeWidth="2.5" />
            <ellipse cx={HEAD.x - 10} cy={HEAD.y - 16} rx="12" ry="7" fill="#FFFFFF" opacity="0.55" />

            <g ref={cheeks} opacity="0.3">
              <ellipse cx="57" cy="89" rx="6" ry="3.6" fill="#FF7AB6" />
              <ellipse cx="103" cy="89" rx="6" ry="3.6" fill="#FF7AB6" />
            </g>

            <path ref={browL} d="M60 61 Q67 57 74 61" stroke="#06223A" strokeWidth="3" strokeLinecap="round" fill="none" />
            <path ref={browR} d="M86 61 Q93 57 100 61" stroke="#06223A" strokeWidth="3" strokeLinecap="round" fill="none" />

            <Eye kind={look.eyes[0]} cx={EYE_L.x} cy={EYE_L.y} eyeRef={eyeL} pupilRef={pupilL} />
            <Eye kind={look.eyes[1]} cx={EYE_R.x} cy={EYE_R.y} eyeRef={eyeR} pupilRef={pupilR} />

            <path
              ref={mouthRef}
              d={mouthShape('smile', 0, 1).d}
              fill="none"
              stroke="#06223A"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        </g>
      </svg>
    </div>
  )
}
