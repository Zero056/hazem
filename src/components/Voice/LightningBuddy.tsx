import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { createBolt, drawBolt, fitCanvas, type Bolt } from '../../lib/lightning'
import { getAnchor, onPulse } from '../../lib/narration'
import { isSpeaking } from '../../lib/voice'
import { strike } from '../Electric/ElectricLayer'

const EASE = [0.22, 1, 0.36, 1] as const

/* Character geometry (SVG units). The bolt is drawn chunky so a face fits. */
const BODY = 'M60 4 L118 4 L92 62 L128 62 L48 178 L70 96 L24 96 Z'
const VIEW_W = 152
const VIEW_H = 184
const EYE_L = { x: 55, y: 71 }
const EYE_R = { x: 86, y: 71 }
const MOUTH = { x: 70, y: 90 }

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

/** Mouth shape: closed smile at 0, an open talking "O" toward 1. */
function mouthPath(open: number, width: number) {
  const w = 11 * width
  const { x, y } = MOUTH
  if (open < 0.06) return `M${x - w} ${y} Q${x} ${y + 7} ${x + w} ${y}`
  const top = y - 1.5 - open * 2.5
  const bottom = y + 2 + open * 10
  const dip = y + (bottom - y) * 1.3
  return `M${x - w} ${y} Q${x} ${top} ${x + w} ${y} C${x + w * 0.85} ${dip} ${x - w * 0.85} ${dip} ${x - w} ${y} Z`
}

type Props = {
  ready: boolean
  /** Whether the character is mid-presentation (affects the idle invite). */
  busy: boolean
  onClick: () => void
  /** Speech bubble content; null hides it. */
  bubble: ReactNode | null
  invite: ReactNode
}

/**
 * The lightning character — Hazem's stand-in. It floats beside whatever is
 * being presented, idles near the visitor's cursor, looks at the pointer,
 * blinks, and lip-syncs to the voice. All motion runs in one rAF loop that
 * writes straight to the DOM, so it stays smooth without React re-renders.
 */
export default function LightningBuddy({ ready, busy, onClick, bubble, invite }: Props) {
  const rootRef = useRef<HTMLDivElement | null>(null)
  const bodyRef = useRef<HTMLButtonElement | null>(null)
  const bubbleRef = useRef<HTMLDivElement | null>(null)
  const trailRef = useRef<HTMLCanvasElement | null>(null)
  const mouthRef = useRef<SVGPathElement | null>(null)
  const pupilL = useRef<SVGGElement | null>(null)
  const pupilR = useRef<SVGGElement | null>(null)
  const eyeL = useRef<SVGGElement | null>(null)
  const eyeR = useRef<SVGGElement | null>(null)
  const brows = useRef<SVGGElement | null>(null)
  const cheeks = useRef<SVGGElement | null>(null)
  const energy = useRef(0)
  const hoverRef = useRef(false)
  const [showInvite, setShowInvite] = useState(false)
  const [hover, setHover] = useState(false)

  useEffect(() => onPulse((amount) => (energy.current = Math.min(1, energy.current + amount))), [])

  // Say hello a moment after arriving, then step back.
  useEffect(() => {
    if (!ready) return
    const show = window.setTimeout(() => setShowInvite(true), 1600)
    const hide = window.setTimeout(() => setShowInvite(false), 9000)
    return () => {
      window.clearTimeout(show)
      window.clearTimeout(hide)
    }
  }, [ready])

  useEffect(() => {
    if (!ready) return
    const root = rootRef.current
    const trail = trailRef.current
    const tctx = trail?.getContext('2d') ?? null
    if (!root) return

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const coarse = window.matchMedia('(pointer: coarse)').matches
    let tsize = trail && tctx ? fitCanvas(trail, tctx) : { width: 0, height: 0 }
    let bolts: Bolt[] = []

    const pointer = { x: -1, y: -1, movedAt: 0 }
    const st = {
      x: window.innerWidth + 140,
      y: -160,
      vx: 0,
      vy: 0,
      smooth: 0,
      mouth: 0,
      mouthW: 1,
      nextViseme: 0,
      lookX: 0,
      lookY: 0,
      blinkAt: performance.now() + 2500,
      blinkUntil: 0,
      lastScroll: window.scrollY,
      scrollVel: 0,
      lastTrail: 0,
      prevX: 0,
      prevY: 0,
    }
    st.prevX = st.x
    st.prevY = st.y
    let frame = 0

    const target = (vw: number, vh: number) => {
      const mobile = vw < 768 || coarse
      const home = { x: vw - (mobile ? 54 : 92), y: vh - (mobile ? 112 : 128) }
      const anchor = getAnchor()
      if (anchor) {
        if (mobile) return home
        const r = anchor.getBoundingClientRect()
        if (r.bottom < 60 || r.top > vh - 60) return home
        let x: number
        if (vw - r.right > 200) x = r.right + 100
        else if (r.left > 200) x = r.left - 100
        else x = vw - 110
        return { x, y: clamp(r.top + 100, 140, vh - 170) }
      }
      if (!mobile && pointer.x >= 0 && !reduced) {
        // Lazy companion: hover near the visitor's cursor, but hold still
        // when they come close (so they can click it).
        const near = Math.hypot(pointer.x - st.x, pointer.y - st.y) < 130
        if (near || hoverRef.current) return { x: st.x, y: st.y }
        const side = pointer.x > vw - 260 ? -1 : 1
        return {
          x: clamp(pointer.x + 150 * side, 80, vw - 80),
          y: clamp(pointer.y + 60, 120, vh - 120),
        }
      }
      return home
    }

    const loop = (now: number) => {
      const vw = window.innerWidth
      const vh = window.innerHeight
      const mobile = vw < 768 || coarse
      const t = target(vw, vh)

      // Critically-damped-ish spring: soft, floaty, never jittery.
      const following = !getAnchor()
      const k = following ? 0.018 : 0.03
      const damp = following ? 0.86 : 0.82
      st.vx = (st.vx + (t.x - st.x) * k) * damp
      st.vy = (st.vy + (t.y - st.y) * k) * damp
      st.x += st.vx
      st.y += st.vy

      const scroll = window.scrollY
      st.scrollVel += (scroll - st.lastScroll - st.scrollVel) * 0.2
      st.lastScroll = scroll

      const talking = isSpeaking() || energy.current > 0.12
      st.smooth += (energy.current - st.smooth) * 0.28
      const e = st.smooth

      const bob = reduced ? 0 : Math.sin(now / 650) * 7
      const sway = reduced ? 0 : Math.sin(now / 1200) * 4
      const tilt = clamp(st.vx * 1.8 + sway + (talking ? Math.sin(now / 180) * e * 4 : 0), -26, 26)
      const lean = clamp(st.scrollVel * 0.004, -0.08, 0.08)
      const scale = mobile ? 0.68 : 1
      const sx = scale * (1 - e * 0.04 - Math.abs(lean) * 0.5)
      const sy = scale * (1 + e * 0.07 + Math.abs(lean))
      root.style.transform = `translate3d(${st.x}px, ${st.y + bob}px, 0) translate(-50%, -50%) rotate(${tilt}deg) scale(${sx}, ${sy})`
      root.style.filter = `drop-shadow(0 0 ${10 + e * 22}px rgba(59,201,255,${0.55 + e * 0.4}))`

      // Lip-sync: pick a new mouth shape every ~90ms while talking.
      if (talking && now > st.nextViseme) {
        st.nextViseme = now + 70 + Math.random() * 60
        st.mouthW = 0.75 + Math.random() * 0.45
      }
      const openTo = talking ? clamp(0.25 + e * 0.9 * (0.55 + Math.random() * 0.45), 0, 1) : hoverRef.current ? 0.12 : 0
      st.mouth += (openTo - st.mouth) * 0.35
      mouthRef.current?.setAttribute('d', mouthPath(st.mouth, talking ? st.mouthW : hoverRef.current ? 1.15 : 1))

      // Eyes follow the pointer (or glance at the reader while presenting).
      let lx = 0
      let ly = 0
      if (pointer.x >= 0) {
        const dx = pointer.x - st.x
        const dy = pointer.y - st.y
        const len = Math.hypot(dx, dy) || 1
        const reach = Math.min(1, len / 220)
        lx = (dx / len) * 3.6 * reach
        ly = (dy / len) * 3.6 * reach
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
      const lid = now < st.blinkUntil ? 0.12 : 1 + (talking ? e * 0.08 : 0)
      eyeL.current?.setAttribute('transform', `translate(${EYE_L.x} ${EYE_L.y}) scale(1 ${lid}) translate(${-EYE_L.x} ${-EYE_L.y})`)
      eyeR.current?.setAttribute('transform', `translate(${EYE_R.x} ${EYE_R.y}) scale(1 ${lid}) translate(${-EYE_R.x} ${-EYE_R.y})`)
      brows.current?.setAttribute('transform', `translate(0 ${-(e * 4 + (hoverRef.current ? 2 : 0)).toFixed(2)})`)
      cheeks.current?.setAttribute('opacity', String(0.25 + e * 0.5 + (hoverRef.current ? 0.2 : 0)))

      // Speech bubble rides along, beside the character.
      const bubbleEl = bubbleRef.current
      if (bubbleEl) {
        const bw = bubbleEl.offsetWidth
        const bh = bubbleEl.offsetHeight
        let left: number
        let top: number
        if (mobile) {
          left = 16
          top = clamp(st.y - 70 - bh, 70, vh - bh - 16)
        } else {
          const toLeft = st.x > vw / 2
          left = toLeft ? st.x - 78 - bw : st.x + 78
          left = clamp(left, 16, vw - bw - 16)
          top = clamp(st.y - bh / 2 - 30, 80, vh - bh - 16)
        }
        bubbleEl.style.transform = `translate3d(${left}px, ${top}px, 0)`
      }

      // Electric trail while flying.
      if (tctx && trail) {
        tctx.clearRect(0, 0, tsize.width, tsize.height)
        const speed = Math.hypot(st.vx, st.vy)
        if (!reduced && speed > 3.5 && now - st.lastTrail > 45) {
          st.lastTrail = now
          bolts.push(
            createBolt({ x: st.prevX, y: st.prevY + 40 * scale }, { x: st.x, y: st.y + 40 * scale }, {
              branches: 0,
              width: 0.9 + Math.min(1.5, speed / 10),
              life: 320,
              chaos: 0.5,
              intensity: Math.min(1, speed / 14),
            }),
          )
          st.prevX = st.x
          st.prevY = st.y
        } else if (speed <= 3.5) {
          st.prevX = st.x
          st.prevY = st.y
        }
        bolts = bolts.filter((b) => drawBolt(tctx, b, now))
      }

      energy.current *= 0.9
      frame = requestAnimationFrame(loop)
    }

    const onMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return
      pointer.x = event.clientX
      pointer.y = event.clientY
      pointer.movedAt = performance.now()
    }
    const onLeave = () => {
      pointer.x = -1
      pointer.y = -1
    }
    const onResize = () => {
      if (trail && tctx) tsize = fitCanvas(trail, tctx)
    }

    // Arrive with a strike.
    const arrive = window.setTimeout(() => {
      const vw = window.innerWidth
      const vh = window.innerHeight
      strike(vw - (vw < 768 ? 54 : 92), vh - (vw < 768 ? 112 : 128))
    }, 900)

    frame = requestAnimationFrame(loop)
    window.addEventListener('pointermove', onMove, { passive: true })
    document.addEventListener('mouseleave', onLeave)
    window.addEventListener('resize', onResize)
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(arrive)
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('mouseleave', onLeave)
      window.removeEventListener('resize', onResize)
    }
  }, [ready])

  const setHovering = (value: boolean) => {
    hoverRef.current = value
    setHover(value)
  }

  const bubbleContent = bubble ?? ((showInvite || hover) && !busy ? invite : null)

  return (
    <div data-no-speak aria-live="off">
      <canvas ref={trailRef} aria-hidden className="pointer-events-none fixed inset-0 z-[88] h-full w-full" />

      <div
        ref={bubbleRef}
        className="pointer-events-none fixed left-0 top-0 z-[91] w-[min(340px,calc(100vw-2rem))]"
        style={{ transform: 'translate3d(-9999px,0,0)' }}
      >
        <AnimatePresence>
          {ready && bubbleContent ? (
            <motion.div
              key="bubble"
              className="glass pointer-events-auto rounded-2xl p-4 shadow-card"
              initial={{ opacity: 0, scale: 0.9, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 6 }}
              transition={{ duration: 0.35, ease: EASE }}
            >
              {bubbleContent}
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>

      <div
        ref={rootRef}
        className="pointer-events-none fixed left-0 top-0 z-[92] will-change-transform"
        style={{ opacity: ready ? 1 : 0, transition: 'opacity 0.6s', transform: 'translate3d(-9999px,0,0)' }}
      >
        <button
          ref={bodyRef}
          type="button"
          onClick={onClick}
          onMouseEnter={() => setHovering(true)}
          onMouseLeave={() => setHovering(false)}
          onFocus={() => setHovering(true)}
          onBlur={() => setHovering(false)}
          className="pointer-events-auto block rounded-3xl"
          aria-label={busy ? 'Pause the lightning guide' : 'Let the lightning guide introduce Hazem'}
        >
          <svg width={VIEW_W * 0.72} height={VIEW_H * 0.72} viewBox={`0 0 ${VIEW_W} ${VIEW_H}`} aria-hidden>
            <defs>
              <linearGradient id="buddy-body" x1="0.2" y1="0" x2="0.7" y2="1">
                <stop offset="0%" stopColor="#F2FDFF" />
                <stop offset="38%" stopColor="#8FE2FF" />
                <stop offset="72%" stopColor="#3BC9FF" />
                <stop offset="100%" stopColor="#7C5CFF" />
              </linearGradient>
              <radialGradient id="buddy-shine" cx="0.35" cy="0.2" r="0.6">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.85" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Body */}
            <path d={BODY} fill="url(#buddy-body)" stroke="#BFF1FF" strokeWidth="7" strokeLinejoin="round" />
            <path d={BODY} fill="url(#buddy-shine)" />
            <path d={BODY} fill="none" stroke="#EAFBFF" strokeOpacity="0.9" strokeWidth="1.6" strokeLinejoin="round" />

            {/* Cheeks */}
            <g ref={cheeks} opacity="0.3">
              <ellipse cx="41" cy="86" rx="6" ry="3.5" fill="#7C5CFF" />
              <ellipse cx="99" cy="86" rx="6" ry="3.5" fill="#7C5CFF" />
            </g>

            {/* Brows */}
            <g ref={brows}>
              <path d="M47 57 Q55 53 63 57" stroke="#06223A" strokeWidth="3" strokeLinecap="round" fill="none" />
              <path d="M78 57 Q86 53 94 57" stroke="#06223A" strokeWidth="3" strokeLinecap="round" fill="none" />
            </g>

            {/* Eyes */}
            {[
              { ref: eyeL, pupil: pupilL, ...EYE_L },
              { ref: eyeR, pupil: pupilR, ...EYE_R },
            ].map((eye, i) => (
              <g key={i} ref={eye.ref}>
                <ellipse cx={eye.x} cy={eye.y} rx="9" ry="10.5" fill="#FFFFFF" stroke="#06223A" strokeWidth="1.4" />
                <g ref={eye.pupil}>
                  <circle cx={eye.x} cy={eye.y + 1} r="4.8" fill="#06223A" />
                  <circle cx={eye.x + 1.6} cy={eye.y - 1} r="1.6" fill="#FFFFFF" />
                </g>
              </g>
            ))}

            {/* Mouth */}
            <path
              ref={mouthRef}
              d={mouthPath(0, 1)}
              fill="#06223A"
              stroke="#06223A"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>
    </div>
  )
}
