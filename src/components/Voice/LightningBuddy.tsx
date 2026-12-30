import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { createBolt, drawBolt, fitCanvas, type Bolt } from '../../lib/lightning'
import { currentMood, flashMood, getAnchor, onPulse, type Mood } from '../../lib/narration'
import { isSpeaking } from '../../lib/voice'
import { strike } from '../Electric/ElectricLayer'
import LightningFigure, { newDrive, VIEW_H } from './LightningFigure'

const EASE = [0.22, 1, 0.36, 1] as const
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
const FIGURE_SCALE = 0.56

type Props = {
  ready: boolean
  /** Whether the character is mid-presentation (affects the idle invite). */
  busy: boolean
  onClick: () => void
  /** Speech bubble content; null hides it. */
  bubble: ReactNode | null
  invite: ReactNode
  pauseLabel: string
  playLabel: string
}

/**
 * Moves Zero, the site's guide, around the site: it flies beside whatever is
 * being presented, keeps the visitor company near their cursor, reacts with
 * emotions (happy on hover, surprised by strikes, sleepy when left alone,
 * proud of the work…), and leaves an electric trail as it flies.
 */
export default function LightningBuddy({ ready, busy, onClick, bubble, invite, pauseLabel, playLabel }: Props) {
  const rootRef = useRef<HTMLDivElement | null>(null)
  const bubbleRef = useRef<HTMLDivElement | null>(null)
  const trailRef = useRef<HTMLCanvasElement | null>(null)
  const drive = useRef(newDrive())
  const energy = useRef(0)
  const hoverRef = useRef(false)
  const [showInvite, setShowInvite] = useState(false)
  const [hover, setHover] = useState(false)
  const [anchored, setAnchored] = useState(false)

  useEffect(() => onPulse((amount) => (energy.current = Math.min(1, energy.current + amount))), [])

  // Say hello a moment after arriving, then step back.
  useEffect(() => {
    if (!ready) return
    const show = window.setTimeout(() => {
      setShowInvite(true)
      flashMood('happy', 2600)
    }, 1600)
    const hide = window.setTimeout(() => setShowInvite(false), 9500)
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
    let frame = 0
    let lastActivity = performance.now()
    let nextWink = performance.now() + 15000 + Math.random() * 12000
    let lastAnchor: Element | null = null
    let anchorAt = 0

    const pointer = { x: -1, y: -1 }
    const st = { x: window.innerWidth + 140, y: -180, vx: 0, vy: 0, smooth: 0, lastTrail: 0, prevX: 0, prevY: 0 }
    st.prevX = st.x
    st.prevY = st.y

    const target = (vw: number, vh: number) => {
      const mobile = vw < 768 || coarse
      // Rest on the side the text doesn't start from (left in Arabic, right in English).
      const rtl = document.documentElement.dir === 'rtl'
      const inset = mobile ? 42 : 96
      const home = { x: rtl ? inset : vw - inset, y: vh - (mobile ? 74 : 150) }
      const anchor = getAnchor()
      if (anchor) {
        if (mobile) return home
        const r = anchor.getBoundingClientRect()
        if (r.bottom < 60 || r.top > vh - 60) return home
        // Stand beside the content, preferring the side where lines end.
        const roomRight = vw - r.right > 210
        const roomLeft = r.left > 210
        let x: number
        if (rtl ? roomLeft : roomRight) x = rtl ? r.left - 110 : r.right + 110
        else if (rtl ? roomRight : roomLeft) x = rtl ? r.right + 110 : r.left - 110
        else x = rtl ? 110 : vw - 110
        return { x, y: clamp(r.top + 110, 160, vh - 170) }
      }
      if (!mobile && pointer.x >= 0 && !reduced) {
        // The visitor is playing with the portrait: stay in the corner, out of the way.
        const face = document.getElementById('portrait')?.getBoundingClientRect()
        if (
          face &&
          !hoverRef.current &&
          pointer.x > face.left && pointer.x < face.right && pointer.y > face.top && pointer.y < face.bottom
        ) {
          return home
        }
        // A companion: hover near the visitor's cursor, but hold still when
        // they come close (so they can click it).
        const near = Math.hypot(pointer.x - st.x, pointer.y - st.y) < 140
        if (near || hoverRef.current) return { x: st.x, y: st.y }
        const side = pointer.x > vw - 280 ? -1 : 1
        return { x: clamp(pointer.x + 160 * side, 90, vw - 90), y: clamp(pointer.y + 50, 150, vh - 150) }
      }
      return home
    }

    const loop = (now: number) => {
      const vw = window.innerWidth
      const vh = window.innerHeight
      const mobile = vw < 768 || coarse
      const scale = mobile ? 0.58 : 1
      const anchor = getAnchor()
      if (anchor !== lastAnchor) {
        lastAnchor = anchor
        anchorAt = now
        setAnchored(Boolean(anchor))
        if (anchor) setShowInvite(false)
      }

      // Movement: a soft spring, never jittery.
      const goal = target(vw, vh)
      const following = !anchor
      const k = following ? 0.018 : 0.03
      const damp = following ? 0.86 : 0.82
      st.vx = (st.vx + (goal.x - st.x) * k) * damp
      st.vy = (st.vy + (goal.y - st.y) * k) * damp
      st.x += st.vx
      st.y += st.vy
      const speed = Math.hypot(st.vx, st.vy)

      const talking = isSpeaking() || energy.current > 0.14
      st.smooth += (energy.current - st.smooth) * 0.28
      const e = st.smooth

      // Emotion: what is being presented, short reactions, or idle feelings.
      let mood: Mood = currentMood(now) ?? (now - lastActivity > 16000 && !talking ? 'sleepy' : 'neutral')
      if (hoverRef.current && !talking) mood = 'happy'
      if (mood === 'neutral' && now > nextWink) {
        flashMood('wink', 1100)
        nextWink = now + 15000 + Math.random() * 15000
      }
      const r = anchor?.getBoundingClientRect()
      drive.current.mood = mood
      drive.current.vx = st.vx
      drive.current.speed = speed
      drive.current.pointDir = r ? Math.sign(r.left + r.width / 2 - st.x) || -1 : -1
      drive.current.pointing = Boolean(anchor) && now - anchorAt < 1700

      const tilt = clamp(st.vx * 1.4 + (reduced ? 0 : Math.sin(now / 1300) * 3), -18, 18)
      root.style.transform = `translate3d(${st.x}px, ${st.y}px, 0) translate(-50%, -50%) rotate(${tilt}deg) scale(${scale})`

      // The speech bubble rides along.
      const bubbleEl = bubbleRef.current
      if (bubbleEl) {
        const bw = bubbleEl.offsetWidth
        const bh = bubbleEl.offsetHeight
        let bl: number
        let bt: number
        if (mobile) {
          bl = 16
          bt = clamp(st.y - 95 - bh, 70, vh - bh - 16)
        } else {
          const toLeft = st.x > vw / 2
          bl = clamp(toLeft ? st.x - 85 - bw : st.x + 85, 16, vw - bw - 16)
          bt = clamp(st.y - bh / 2 - 55, 80, vh - bh - 16)
        }
        bubbleEl.style.transform = `translate3d(${bl}px, ${bt}px, 0)`
      }

      // Electricity: a flight trail plus crackles over the body.
      if (tctx && trail) {
        tctx.clearRect(0, 0, tsize.width, tsize.height)
        if (!reduced) {
          const feet = (VIEW_H * FIGURE_SCALE * scale) / 2 - 8
          if (speed > 3.5 && now - st.lastTrail > 45) {
            st.lastTrail = now
            bolts.push(
              createBolt({ x: st.prevX, y: st.prevY + feet }, { x: st.x, y: st.y + feet }, {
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
          if (Math.random() < 0.015 + e * 0.12) {
            const bx = st.x + (Math.random() - 0.5) * 70 * scale
            const by = st.y + (Math.random() - 0.5) * 150 * scale
            const a = Math.random() * Math.PI * 2
            const len = 16 + Math.random() * 26 + e * 20
            bolts.push(
              createBolt({ x: bx, y: by }, { x: bx + Math.cos(a) * len, y: by + Math.sin(a) * len }, {
                branches: e > 0.5 ? 1 : 0,
                width: 0.8 + e,
                life: 160 + Math.random() * 120,
                chaos: 0.55,
                intensity: 0.7,
              }),
            )
          }
        }
        bolts = bolts.filter((b) => drawBolt(tctx, b, now))
      }

      energy.current *= 0.9
      frame = requestAnimationFrame(loop)
    }

    const wake = () => {
      if (performance.now() - lastActivity > 16000) flashMood('surprised', 900)
      lastActivity = performance.now()
    }
    const onMove = (event: PointerEvent) => {
      wake()
      if (event.pointerType === 'touch') return
      pointer.x = event.clientX
      pointer.y = event.clientY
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
      const inset = vw < 768 ? 42 : 96
      strike(document.documentElement.dir === 'rtl' ? inset : vw - inset, vh - (vw < 768 ? 74 : 150))
    }, 900)

    frame = requestAnimationFrame(loop)
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('scroll', wake, { passive: true })
    window.addEventListener('keydown', wake)
    document.addEventListener('mouseleave', onLeave)
    window.addEventListener('resize', onResize)
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(arrive)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('scroll', wake)
      window.removeEventListener('keydown', wake)
      document.removeEventListener('mouseleave', onLeave)
      window.removeEventListener('resize', onResize)
    }
  }, [ready])

  const setHovering = (value: boolean) => {
    hoverRef.current = value
    setHover(value)
  }

  const handleClick = () => {
    flashMood('excited', 1400)
    onClick()
  }

  const bubbleContent = bubble ?? ((showInvite || hover) && !busy && !anchored ? invite : null)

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
          type="button"
          onClick={handleClick}
          onMouseEnter={() => setHovering(true)}
          onMouseLeave={() => setHovering(false)}
          onFocus={() => setHovering(true)}
          onBlur={() => setHovering(false)}
          className="pointer-events-auto block rounded-[40px]"
          aria-label={busy ? pauseLabel : playLabel}
        >
          <LightningFigure drive={drive} scale={FIGURE_SCALE} />
        </button>
      </div>
    </div>
  )
}
