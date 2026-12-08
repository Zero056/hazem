/**
 * Synthesised electricity, built live with the Web Audio API (no files):
 *  - hum:      mains-style 50/100 Hz drone with a slow tremolo
 *  - crackle:  short band-passed noise bursts (static discharge)
 *  - zap:      a falling sawtooth sweep with a noise transient
 *  - thunder:  filtered brown noise with a long rolling decay
 *
 * Sound is off until the visitor opts in (starting the voice tour or
 * pressing the sound toggle); browsers also require a user gesture.
 */

type Listener = (enabled: boolean) => void

let ctx: AudioContext | null = null
let master: GainNode | null = null
let noiseBuffer: AudioBuffer | null = null
let brownBuffer: AudioBuffer | null = null
let humNodes: { gain: GainNode; stop: () => void } | null = null
let enabled = false
const listeners = new Set<Listener>()

function audio() {
  if (!ctx) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return null
    ctx = new Ctor()
    master = ctx.createGain()
    master.gain.value = 0.7
    const comp = ctx.createDynamicsCompressor()
    master.connect(comp).connect(ctx.destination)

    const length = ctx.sampleRate * 2
    noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate)
    const white = noiseBuffer.getChannelData(0)
    for (let i = 0; i < length; i += 1) white[i] = Math.random() * 2 - 1

    brownBuffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate)
    const brown = brownBuffer.getChannelData(0)
    let last = 0
    for (let i = 0; i < brown.length; i += 1) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02
      brown[i] = last * 3.5
    }
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

export function getAudioContext() {
  return audio()
}

export function getMaster() {
  audio()
  return master
}

export function isSoundEnabled() {
  return enabled
}

let userMuted = false

/**
 * Turns sound on/off. Pass `byUser: true` from an explicit mute toggle so
 * automatic opt-ins (like clicking the page) never override the visitor's choice.
 */
export function setSoundEnabled(next: boolean, opts: { byUser?: boolean } = {}) {
  if (opts.byUser) userMuted = !next
  enabled = next
  if (next) audio()
  else stopHum()
  listeners.forEach((fn) => fn(enabled))
}

/**
 * Called from inside a click/tap: switches sound on (and wakes the audio
 * engine, which browsers only allow during a gesture) unless the visitor muted it.
 */
export function ensureSound() {
  if (userMuted) return false
  if (!enabled) setSoundEnabled(true)
  else audio()
  return true
}

export function isUserMuted() {
  return userMuted
}

export function onSoundChange(fn: Listener) {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

function noise(buffer: AudioBuffer | null, c: AudioContext) {
  const src = c.createBufferSource()
  src.buffer = buffer
  src.loop = true
  src.loopStart = Math.random()
  return src
}

/** A static crackle. `power` 0–1 scales loudness and length. */
export function crackle(power = 0.6) {
  if (!enabled) return
  const c = audio()
  if (!c || !master) return
  const t = c.currentTime
  const bursts = 1 + Math.floor(Math.random() * 3 * power)
  for (let i = 0; i < bursts; i += 1) {
    const start = t + i * (0.012 + Math.random() * 0.03)
    const src = noise(noiseBuffer, c)
    const band = c.createBiquadFilter()
    band.type = 'bandpass'
    band.frequency.value = 2200 + Math.random() * 4200
    band.Q.value = 0.9 + Math.random() * 2
    const gain = c.createGain()
    const dur = 0.015 + Math.random() * 0.05 * (0.5 + power)
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(0.22 * power + 0.04, start + 0.003)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur)
    src.connect(band).connect(gain).connect(master)
    src.start(start, Math.random())
    src.stop(start + dur + 0.02)
  }
}

/** One sharp, broadband crack — the "snap" of the channel opening. */
function crack(c: AudioContext, out: AudioNode, at: number, level: number, length: number) {
  const src = noise(noiseBuffer, c)
  const hp = c.createBiquadFilter()
  hp.type = 'highpass'
  hp.frequency.value = 900 + Math.random() * 600
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, at)
  g.gain.exponentialRampToValueAtTime(level, at + 0.002)
  g.gain.exponentialRampToValueAtTime(level * 0.25, at + length * 0.3)
  g.gain.exponentialRampToValueAtTime(0.0001, at + length)
  src.connect(hp).connect(g).connect(out)
  src.start(at, Math.random())
  src.stop(at + length + 0.02)
}

/**
 * The sound of a lightning strike, timed to the visual bolt:
 *  1. a sharp crack, plus a quick re-strike crack (real bolts flicker),
 *  2. a crackling electric sizzle that fades with the bolt's glow,
 *  3. a low thunder boom rolling out underneath.
 * `power` 0–1 scales loudness and length.
 */
export function zap(power = 1) {
  if (!enabled) return
  const c = audio()
  if (!c || !master) return
  const t = c.currentTime + 0.005
  const p = Math.max(0.2, Math.min(1, power))

  // Slight random stereo position, so repeated strikes feel alive.
  const pan = c.createStereoPanner ? c.createStereoPanner() : null
  const out: AudioNode = pan ?? master
  if (pan) {
    pan.pan.value = (Math.random() - 0.5) * 0.6
    pan.connect(master)
  }

  // 1. Crack + re-strike.
  crack(c, out, t, 0.55 * p, 0.16)
  crack(c, out, t + 0.05 + Math.random() * 0.05, 0.32 * p, 0.12)
  if (Math.random() < 0.5) crack(c, out, t + 0.13 + Math.random() * 0.05, 0.18 * p, 0.1)

  // 2. Sizzle: band-passed noise, chopped into irregular crackles.
  const sizzle = noise(noiseBuffer, c)
  const band = c.createBiquadFilter()
  band.type = 'bandpass'
  band.frequency.setValueAtTime(6000, t)
  band.frequency.exponentialRampToValueAtTime(2500, t + 0.6)
  band.Q.value = 0.8
  const sg = c.createGain()
  sg.gain.setValueAtTime(0.0001, t)
  let at = t + 0.01
  const end = t + 0.35 + 0.3 * p
  while (at < end) {
    const fade = 1 - (at - t) / (end - t)
    sg.gain.setValueAtTime((0.04 + Math.random() * 0.14) * p * fade, at)
    at += 0.012 + Math.random() * 0.03
  }
  sg.gain.setValueAtTime(0.0001, end)
  sizzle.connect(band).connect(sg).connect(out)
  sizzle.start(t, Math.random())
  sizzle.stop(end + 0.05)

  // 3. Thunder boom underneath.
  const boom = noise(brownBuffer, c)
  const lp = c.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.setValueAtTime(420, t)
  lp.frequency.exponentialRampToValueAtTime(70, t + 1.6)
  const bg = c.createGain()
  bg.gain.setValueAtTime(0.0001, t)
  bg.gain.exponentialRampToValueAtTime(0.55 * p, t + 0.04)
  bg.gain.exponentialRampToValueAtTime(0.2 * p, t + 0.4)
  bg.gain.exponentialRampToValueAtTime(0.0001, t + 1.4 + p * 0.8)
  boom.connect(lp).connect(bg).connect(master)
  boom.start(t, Math.random())
  boom.stop(t + 2.4)
}

/** An airy charge-up swoosh for scene transitions. */
export function whoosh(power = 0.6) {
  if (!enabled) return
  const c = audio()
  if (!c || !master) return
  const t = c.currentTime
  const src = noise(noiseBuffer, c)
  const band = c.createBiquadFilter()
  band.type = 'bandpass'
  band.Q.value = 1.4
  band.frequency.setValueAtTime(380, t)
  band.frequency.exponentialRampToValueAtTime(3800, t + 0.42)
  band.frequency.exponentialRampToValueAtTime(1200, t + 0.7)
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(0.16 * power, t + 0.32)
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.72)

  // A soft tonal rise underneath, like a capacitor charging.
  const osc = c.createOscillator()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(140, t)
  osc.frequency.exponentialRampToValueAtTime(520, t + 0.45)
  const og = c.createGain()
  og.gain.setValueAtTime(0.0001, t)
  og.gain.exponentialRampToValueAtTime(0.05 * power, t + 0.3)
  og.gain.exponentialRampToValueAtTime(0.0001, t + 0.5)

  src.connect(band).connect(g).connect(master)
  osc.connect(og).connect(master)
  src.start(t, Math.random())
  src.stop(t + 0.8)
  osc.start(t)
  osc.stop(t + 0.55)
}

/** A distant, rolling thunder. */
export function thunder(power = 0.6) {
  if (!enabled) return
  const c = audio()
  if (!c || !master) return
  const t = c.currentTime
  const src = noise(brownBuffer, c)
  const lp = c.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.setValueAtTime(900, t)
  lp.frequency.exponentialRampToValueAtTime(120, t + 2.4)
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(0.5 * power, t + 0.06)
  // A second, softer roll for depth.
  g.gain.exponentialRampToValueAtTime(0.18 * power, t + 0.5)
  g.gain.linearRampToValueAtTime(0.3 * power, t + 0.8)
  g.gain.exponentialRampToValueAtTime(0.0001, t + 2.8)
  src.connect(lp).connect(g).connect(master)
  src.start(t)
  src.stop(t + 3)
}

/** A low electrical drone under the narration. */
export function startHum() {
  if (!enabled || humNodes) return
  const c = audio()
  if (!c || !master) return
  const t = c.currentTime
  const gain = c.createGain()
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(0.045, t + 0.8)

  const lp = c.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 420

  const a = c.createOscillator()
  a.type = 'sawtooth'
  a.frequency.value = 50
  const b = c.createOscillator()
  b.type = 'square'
  b.frequency.value = 100.4
  const bGain = c.createGain()
  bGain.gain.value = 0.35

  const lfo = c.createOscillator()
  lfo.frequency.value = 0.35
  const lfoGain = c.createGain()
  lfoGain.gain.value = 0.015
  lfo.connect(lfoGain).connect(gain.gain)

  a.connect(lp)
  b.connect(bGain).connect(lp)
  lp.connect(gain).connect(master)
  ;[a, b, lfo].forEach((o) => o.start(t))

  humNodes = {
    gain,
    stop: () => {
      const now = c.currentTime
      gain.gain.cancelScheduledValues(now)
      gain.gain.setValueAtTime(gain.gain.value, now)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.5)
      ;[a, b, lfo].forEach((o) => o.stop(now + 0.55))
    },
  }
}

export function stopHum() {
  humNodes?.stop()
  humNodes = null
}
