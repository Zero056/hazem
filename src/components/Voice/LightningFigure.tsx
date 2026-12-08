import { useEffect, useId, useRef, useState } from 'react'
import { isTalking, onPulse, type Mood } from '../../lib/narration'
import { isSpeaking } from '../../lib/voice'

/**
 * Hazem's lightning character — a living lightning bolt.
 *
 * No body, no limbs: just the bolt, alive. Its outline bends and breathes,
 * its tail wiggles and trails behind when it flies, current flows around its
 * edge, sparks orbit it, and it hops, leans, shakes or droops with its mood.
 * The face has big expressive eyes (open, wide, happy, star, heart, sleepy,
 * wink) that follow the pointer and blink, brows that act, and a mouth that
 * really talks — cycling through mouth shapes (A, O, E, M) with teeth and
 * tongue whenever the character is speaking or captioning.
 */

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

export const VIEW_W = 160
export const VIEW_H = 220

/** The bolt, clockwise from the top-left corner. */
const BOLT: [number, number][] = [
  [70, 6],
  [138, 6],
  [104, 84],
  [146, 84],
  [58, 214],
  [82, 122],
  [22, 122],
]
const EYE_L = { x: 61, y: 78 }
const EYE_R = { x: 92, y: 78 }
const MOUTH = { x: 79, y: 102 }

/** Polygon → path with softly rounded corners. */
function rounded(points: [number, number][], radius: number) {
  const n = points.length
  let d = ''
  for (let i = 0; i < n; i += 1) {
    const [px, py] = points[(i - 1 + n) % n]
    const [cx, cy] = points[i]
    const [nx, ny] = points[(i + 1) % n]
    const l1 = Math.hypot(px - cx, py - cy)
    const l2 = Math.hypot(nx - cx, ny - cy)
    const r1 = Math.min(radius / l1, 0.45)
    const r2 = Math.min(radius / l2, 0.45)
    const ax = cx + (px - cx) * r1
    const ay = cy + (py - cy) * r1
    const bx = cx + (nx - cx) * r2
    const by = cy + (ny - cy) * r2
    d += `${i ? 'L' : 'M'}${ax.toFixed(1)} ${ay.toFixed(1)} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${bx.toFixed(1)} ${by.toFixed(1)} `
  }
  return `${d}Z`
}

type EyeKind = 'open' | 'wide' | 'happy' | 'heart' | 'closed' | 'star'
type MouthKind = 'smile' | 'grin' | 'o' | 'flat' | 'smirk'

type Look = {
  eyes: [EyeKind, EyeKind]
  /** brow raise L/R (px), tilt L/R (deg) */
  brow: [number, number, number, number]
  mouth: MouthKind
  blush: number
  emote: string | null
}

const LOOKS: Record<Mood, Look> = {
  neutral: { eyes: ['open', 'open'], brow: [0, 0, 0, 0], mouth: 'smile', blush: 0.35, emote: null },
  happy: { eyes: ['happy', 'happy'], brow: [2, 2, 0, 0], mouth: 'grin', blush: 0.9, emote: null },
  excited: { eyes: ['star', 'star'], brow: [5, 5, 0, 0], mouth: 'grin', blush: 0.75, emote: '✦' },
  proud: { eyes: ['open', 'open'], brow: [1, 1, 10, -10], mouth: 'smirk', blush: 0.45, emote: '✦' },
  curious: { eyes: ['open', 'open'], brow: [7, 0, -8, 0], mouth: 'o', blush: 0.3, emote: '?' },
  love: { eyes: ['heart', 'heart'], brow: [3, 3, 0, 0], mouth: 'grin', blush: 1, emote: '♥' },
  surprised: { eyes: ['wide', 'wide'], brow: [8, 8, 0, 0], mouth: 'o', blush: 0.3, emote: '!' },
  sleepy: { eyes: ['closed', 'closed'], brow: [-2, -2, 0, 0], mouth: 'flat', blush: 0.2, emote: 'z' },
  wink: { eyes: ['open', 'happy'], brow: [2, 0, 0, 0], mouth: 'grin', blush: 0.65, emote: null },
}

/** Mouth shapes while talking: [openness, width]. */
const VISEMES: Record<string, [number, number]> = {
  A: [1, 1],
  O: [0.8, 0.62],
  E: [0.5, 1.25],
  U: [0.55, 0.55],
  M: [0.04, 0.9],
}
const VISEME_ORDER = ['A', 'E', 'O', 'M', 'A', 'U', 'E', 'A', 'M', 'O']

function talkMouth(open: number, width: number) {
  const { x, y } = MOUTH
  const w = 15 * width
  const top = y - 2 - open * 2.5
  const bottom = y + 2 + open * 16
  const dip = y + (bottom - y) * 1.28
  return `M${(x - w).toFixed(1)} ${y} Q${x} ${top.toFixed(1)} ${(x + w).toFixed(1)} ${y} C${(x + w * 0.9).toFixed(1)} ${dip.toFixed(1)} ${(x - w * 0.9).toFixed(1)} ${dip.toFixed(1)} ${(x - w).toFixed(1)} ${y} Z`
}

function restMouth(kind: MouthKind): { d: string; filled: boolean } {
  const { x, y } = MOUTH
  switch (kind) {
    case 'grin':
      return { d: `M${x - 15} ${y - 1} Q${x} ${y + 2} ${x + 15} ${y - 1} Q${x + 13} ${y + 15} ${x} ${y + 15} Q${x - 13} ${y + 15} ${x - 15} ${y - 1} Z`, filled: true }
    case 'o':
      return { d: `M${x} ${y - 2} a6 7.5 0 1 0 0.01 0 Z`, filled: true }
    case 'flat':
      return { d: `M${x - 8} ${y + 3} L${x + 8} ${y + 3}`, filled: false }
    case 'smirk':
      return { d: `M${x - 12} ${y + 2} Q${x + 2} ${y + 8} ${x + 14} ${y - 4}`, filled: false }
    default:
      return { d: `M${x - 13} ${y} Q${x} ${y + 10} ${x + 13} ${y}`, filled: false }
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
  const ink = '#06223A'
  if (kind === 'happy')
    return <path d={`M${cx - 9} ${cy + 3} Q${cx} ${cy - 9} ${cx + 9} ${cy + 3}`} stroke={ink} strokeWidth="3.6" strokeLinecap="round" fill="none" />
  if (kind === 'closed')
    return <path d={`M${cx - 9} ${cy + 2} Q${cx} ${cy + 8} ${cx + 9} ${cy + 2}`} stroke={ink} strokeWidth="3.2" strokeLinecap="round" fill="none" />
  if (kind === 'heart')
    return (
      <path
        className="buddy-heart"
        d={`M${cx} ${cy + 9} C${cx - 14} ${cy - 1} ${cx - 9} ${cy - 13} ${cx} ${cy - 5} C${cx + 9} ${cy - 13} ${cx + 14} ${cy - 1} ${cx} ${cy + 9} Z`}
        fill="#FF4F93"
        stroke={ink}
        strokeWidth="1.4"
        style={{ transformOrigin: `${cx}px ${cy}px` }}
      />
    )
  if (kind === 'star')
    return (
      <polygon className="buddy-star" points={star(cx, cy, 11)} fill="#FFE66B" stroke={ink} strokeWidth="1.4" strokeLinejoin="round" style={{ transformOrigin: `${cx}px ${cy}px` }} />
    )
  const wide = kind === 'wide'
  return (
    <g ref={eyeRef}>
      <ellipse cx={cx} cy={cy} rx={wide ? 11 : 9.5} ry={wide ? 13 : 11.5} fill="#FFFFFF" stroke={ink} strokeWidth="1.6" />
      <g ref={pupilRef}>
        <circle cx={cx} cy={cy + 1} r={wide ? 4.4 : 5.6} fill={ink} />
        <circle cx={cx + 2} cy={cy - 1.6} r="2" fill="#FFFFFF" />
        <circle cx={cx - 1.6} cy={cy + 3} r="0.9" fill="#FFFFFF" />
      </g>
    </g>
  )
}

/** Live inputs from whoever is moving the character around. */
export type FigureDrive = {
  mood: Mood
  /** horizontal velocity (px/frame): the tail trails, the body leans */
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
  const boltRef = useRef<SVGPathElement | null>(null)
  const edgeRef = useRef<SVGPathElement | null>(null)
  const faceRef = useRef<SVGGElement | null>(null)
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
  const cheeks = useRef<SVGGElement | null>(null)
  const sparks = useRef<(SVGCircleElement | null)[]>([])
  const energy = useRef(0)
  const [mood, setMood] = useState<Mood>(drive.current.mood)
  const [emotes, setEmotes] = useState<{ id: number; char: string; x: number }[]>([])

  useEffect(() => onPulse((amount) => (energy.current = Math.min(1, energy.current + amount))), [])

  // Floating emotes while a mood calls for them.
  useEffect(() => {
    const char = LOOKS[mood].emote
    if (!char) return
    let id = Date.now()
    const timers: number[] = []
    const spawn = () => {
      id += 1
      const item = { id, char, x: 55 + Math.random() * 30 }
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
      visemeAt: 0,
      visemeIndex: 0,
      lookX: 0,
      lookY: 0,
      blinkAt: performance.now() + 2000,
      blinkUntil: 0,
      brow: [0, 0, 0, 0],
      blush: 0.35,
      shownMood: drive.current.mood,
      lean: 0,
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
      const talking = isTalking() || isSpeaking() || energy.current > 0.16
      if (talking) energy.current = Math.max(energy.current, 0.25 + Math.random() * 0.15)
      st.smooth += (energy.current - st.smooth) * 0.25
      const e = st.smooth
      const r = reduced ? 0 : 1

      /* --- the bolt breathes, bends and wiggles its tail --- */
      const swayTop = r * (Math.sin(t * 1.6) * 3 + clamp(d.vx, -12, 12) * 0.5)
      const tailX = r * (Math.sin(t * 3.2) * 6 - clamp(d.vx, -14, 14) * 1.6)
      const tailY = r * Math.sin(t * 2.4) * 3
      const breathe = r * (Math.sin(t * 2.1) * 2 + (talking ? Math.sin(t * 9) * 1.5 : 0))
      const pts = BOLT.map(([x, y], i): [number, number] => {
        if (i === 0 || i === 1) return [x + swayTop, y]
        if (i === 4) return [x + tailX, y + tailY]
        if (i === 3) return [x + breathe, y]
        if (i === 6) return [x - breathe, y]
        return [x, y]
      })
      const path = rounded(pts, 9)
      boltRef.current?.setAttribute('d', path)
      edgeRef.current?.setAttribute('d', path)

      /* --- whole-body motion per mood --- */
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
          sy = 1.04
          break
        case 'curious':
          rot = -10 + Math.sin(t * 1.5) * 2
          break
        case 'love':
          hop = Math.sin(t * 2) * 4
          rot = Math.sin(t * 2) * 4
          break
        case 'surprised':
          hop = -9
          rot = Math.sin(t * 38) * 3
          sy = 1.06
          sx = 0.96
          break
        case 'sleepy':
          rot = 11
          sy = 0.95
          hop = Math.sin(t * 1.2) * 2
          break
        case 'wink':
          rot = 6
          break
        default:
          hop = Math.sin(t * 1.6) * 3
      }
      if (talking) {
        rot += Math.sin(t * 4.5) * 2.5
        sy += st.open * 0.035
      }
      const leanTo = d.pointing ? d.pointDir * 9 : 0
      st.lean += (leanTo - st.lean) * 0.08
      rot += st.lean
      bodyRef.current?.setAttribute(
        'transform',
        `translate(80 ${(205 + hop * r).toFixed(2)}) rotate(${(rot * r).toFixed(2)}) scale(${sx.toFixed(3)} ${sy.toFixed(3)}) translate(-80 -205)`,
      )
      faceRef.current?.setAttribute('transform', `translate(${(swayTop * 0.5).toFixed(2)} 0)`)

      const wrap = wrapRef.current
      if (wrap) wrap.style.filter = `drop-shadow(0 0 ${12 + e * 18}px rgba(59,201,255,${0.55 + e * 0.4}))`

      /* --- mouth: real talking shapes --- */
      if (talking) {
        if (now > st.visemeAt) {
          st.visemeAt = now + 75 + Math.random() * 85
          st.visemeIndex = (st.visemeIndex + 1 + (Math.random() < 0.3 ? 1 : 0)) % VISEME_ORDER.length
        }
        const [o, w] = VISEMES[VISEME_ORDER[st.visemeIndex]]
        st.open += (clamp(o * (0.75 + e * 0.4), 0, 1) - st.open) * 0.45
        st.width += (w - st.width) * 0.45
      } else {
        st.open += (0 - st.open) * 0.3
        st.width += (1 - st.width) * 0.3
      }
      const mouth = mouthRef.current
      if (mouth) {
        if (st.open > 0.06) {
          const dm = talkMouth(st.open, st.width)
          mouth.setAttribute('d', dm)
          mouth.setAttribute('fill', '#06223A')
          mouthClipRef.current?.setAttribute('d', dm)
          insideRef.current?.setAttribute('opacity', st.open > 0.3 ? '1' : '0')
          tongueRef.current?.setAttribute('cy', (MOUTH.y + 4 + st.open * 13).toFixed(1))
          tongueRef.current?.setAttribute('rx', (8 * st.width).toFixed(1))
        } else {
          const rest = restMouth(look.mouth)
          mouth.setAttribute('d', rest.d)
          mouth.setAttribute('fill', rest.filled ? '#06223A' : 'none')
          mouthClipRef.current?.setAttribute('d', rest.filled ? rest.d : 'M0 0Z')
          insideRef.current?.setAttribute('opacity', look.mouth === 'grin' ? '1' : '0')
          tongueRef.current?.setAttribute('cy', String(MOUTH.y + 13))
          tongueRef.current?.setAttribute('rx', '8')
        }
      }

      /* --- eyes follow the pointer (or what's being presented) and blink --- */
      let lx = d.pointing ? d.pointDir * 2.6 : 0
      let ly = m === 'curious' ? -3 : 0
      if (pointer.x >= 0 && wrap && !d.pointing) {
        const rect = wrap.getBoundingClientRect()
        const dx = pointer.x - (rect.left + rect.width / 2)
        const dy = pointer.y - (rect.top + rect.height * 0.36)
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

      /* --- brows and blush --- */
      for (let i = 0; i < 4; i += 1) {
        const extra = i < 2 && talking ? Math.abs(Math.sin(t * 3 + i)) * 2.5 : 0
        st.brow[i] += (look.brow[i] + extra - st.brow[i]) * 0.18
      }
      browL.current?.setAttribute('transform', `translate(0 ${(-st.brow[0]).toFixed(2)}) rotate(${st.brow[2].toFixed(2)} ${EYE_L.x} 62)`)
      browR.current?.setAttribute('transform', `translate(0 ${(-st.brow[1]).toFixed(2)}) rotate(${st.brow[3].toFixed(2)} ${EYE_R.x} 62)`)
      st.blush += (look.blush + e * 0.2 - st.blush) * 0.1
      cheeks.current?.setAttribute('opacity', st.blush.toFixed(2))

      /* --- sparks orbiting the bolt --- */
      sparks.current.forEach((el, i) => {
        if (!el) return
        const a = t * (1.2 + i * 0.35) * (i % 2 ? -1 : 1) + i * 2.1
        el.setAttribute('cx', (80 + Math.cos(a) * (74 + i * 6)).toFixed(1))
        el.setAttribute('cy', (110 + Math.sin(a) * (92 - i * 8) * 0.55).toFixed(1))
        el.setAttribute('opacity', reduced ? '0' : (0.35 + 0.65 * Math.abs(Math.sin(t * 6 + i)) * (0.5 + e)).toFixed(2))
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
  const initial = rounded(BOLT, 9)
  const id = (name: string) => `${name}-${uid}`

  return (
    <div ref={wrapRef} className={`relative ${className}`} style={{ width: VIEW_W * scale, height: VIEW_H * scale }}>
      <div aria-hidden className="pointer-events-none absolute inset-0">
        {emotes.map((item) => (
          <span
            key={item.id}
            className="buddy-emote"
            style={{ left: `${item.x}%`, color: item.char === '♥' ? '#FF4F93' : item.char === 'z' ? '#B8F3FF' : '#FFE66B' }}
          >
            {item.char}
          </span>
        ))}
      </div>

      <svg width={VIEW_W * scale} height={VIEW_H * scale} viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} aria-hidden overflow="visible">
        <defs>
          <linearGradient id={id('body')} x1="0.25" y1="0" x2="0.55" y2="1">
            <stop offset="0%" stopColor="#F4FDFF" />
            <stop offset="35%" stopColor="#9FE6FF" />
            <stop offset="70%" stopColor="#3BC9FF" />
            <stop offset="100%" stopColor="#7C5CFF" />
          </linearGradient>
          <radialGradient id={id('shine')} cx="0.38" cy="0.18" r="0.55">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </radialGradient>
          <clipPath id={id('mouth')}>
            <path ref={mouthClipRef} d="M0 0Z" />
          </clipPath>
        </defs>

        {/* Orbiting sparks */}
        {[0, 1, 2].map((i) => (
          <circle
            key={i}
            ref={(el) => {
              sparks.current[i] = el
            }}
            r={i === 1 ? 2.6 : 2}
            fill="#EAFBFF"
            cx="80"
            cy="110"
            opacity="0"
          />
        ))}

        <g ref={bodyRef}>
          {/* The bolt */}
          <path ref={boltRef} d={initial} fill={`url(#${id('body')})`} stroke="#CFF6FF" strokeWidth="5" strokeLinejoin="round" />
          <path d={initial} fill={`url(#${id('shine')})`} opacity="0.7" style={{ pointerEvents: 'none' }} />
          {/* Current flowing around the edge */}
          <path
            ref={edgeRef}
            d={initial}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2.4"
            strokeLinecap="round"
            pathLength={600}
            strokeDasharray="34 120 12 90"
            className="bolt-current"
          />

          {/* Face */}
          <g ref={faceRef}>
            <g ref={cheeks} opacity="0.35">
              <ellipse cx="45" cy="100" rx="7.5" ry="4.5" fill="#FF7AB6" />
              <ellipse cx="114" cy="100" rx="7.5" ry="4.5" fill="#FF7AB6" />
            </g>

            <path ref={browL} d={`M${EYE_L.x - 9} 63 Q${EYE_L.x} 57 ${EYE_L.x + 9} 63`} stroke="#06223A" strokeWidth="3.4" strokeLinecap="round" fill="none" />
            <path ref={browR} d={`M${EYE_R.x - 9} 63 Q${EYE_R.x} 57 ${EYE_R.x + 9} 63`} stroke="#06223A" strokeWidth="3.4" strokeLinecap="round" fill="none" />

            <Eye kind={look.eyes[0]} cx={EYE_L.x} cy={EYE_L.y} eyeRef={eyeL} pupilRef={pupilL} />
            <Eye kind={look.eyes[1]} cx={EYE_R.x} cy={EYE_R.y} eyeRef={eyeR} pupilRef={pupilR} />

            <path
              ref={mouthRef}
              d={restMouth('smile').d}
              fill="none"
              stroke="#06223A"
              strokeWidth="3.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Teeth and tongue, visible inside an open mouth */}
            <g ref={insideRef} clipPath={`url(#${id('mouth')})`} opacity="0">
              <rect x={MOUTH.x - 20} y={MOUTH.y - 6} width="40" height="8.5" rx="2" fill="#FFFFFF" />
              <ellipse ref={tongueRef} cx={MOUTH.x} cy={MOUTH.y + 13} rx="8" ry="6" fill="#FF6FA5" />
            </g>
          </g>
        </g>
      </svg>
    </div>
  )
}
