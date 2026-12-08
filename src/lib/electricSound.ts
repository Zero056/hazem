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

export function setSoundEnabled(next: boolean) {
  enabled = next
  if (next) audio()
  else stopHum()
  listeners.forEach((fn) => fn(enabled))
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

/** The sound of a bolt landing. */
export function zap(power = 1) {
  if (!enabled) return
  const c = audio()
  if (!c || !master) return
  const t = c.currentTime

  const osc = c.createOscillator()
  osc.type = 'sawtooth'
  osc.frequency.setValueAtTime(1400, t)
  osc.frequency.exponentialRampToValueAtTime(60, t + 0.28)
  const lp = c.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.setValueAtTime(5000, t)
  lp.frequency.exponentialRampToValueAtTime(300, t + 0.3)
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(0.18 * power, t + 0.005)
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32)
  osc.connect(lp).connect(g).connect(master)
  osc.start(t)
  osc.stop(t + 0.35)

  crackle(Math.min(1, power))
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
