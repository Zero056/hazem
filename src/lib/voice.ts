/**
 * A small, defensive wrapper around the Web Speech API.
 *
 * Browser quirks it smooths over:
 *  - iOS / Safari only allow speech that starts inside a user gesture:
 *    `unlockSpeech()` speaks a silent utterance during the first click.
 *  - Chrome sometimes drops an utterance queued right after `cancel()`:
 *    we wait a beat after cancelling before speaking again.
 *  - Utterances garbage-collected mid-speech never fire `end` (Chrome):
 *    live utterances are held in a Set.
 *  - Some engines never fire `end` at all: a watchdog resolves anyway, so a
 *    tour can never get stuck.
 *  - Voices load asynchronously (and Safari rarely fires `voiceschanged`):
 *    we listen *and* poll briefly.
 */

import { lineKey, normalizeLine } from './voiceKey'
import { getAudioContext } from './electricSound'

export const ttsSupported =
  typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window

let chosen: SpeechSynthesisVoice | null = null
let preferred: string[] = []
let wantedLang = 'en-US'
let unlocked = false
let lastCancel = 0
const live = new Set<SpeechSynthesisUtterance>()

const norm = (lang: string) => lang.replace('_', '-').toLowerCase()
const baseLang = () => norm(wantedLang).slice(0, 2)

/* ------------------------------------------------------------------ */
/* Recorded voice: public/voice/<lang>/<key>.mp3 (see scripts/)         */
/* ------------------------------------------------------------------ */

const recordings = new Map<string, Set<string>>()
const loadingRecordings = new Set<string>()
let player: HTMLAudioElement | null = null
let stopPlayer: (() => void) | null = null
let audioUnlocked = false

function loadRecordings(lang: string) {
  if (typeof window === 'undefined' || recordings.has(lang) || loadingRecordings.has(lang)) return
  loadingRecordings.add(lang)
  fetch(`${import.meta.env.BASE_URL}voice/${lang}/manifest.json`)
    .then((response) => (response.ok ? response.json() : null))
    .then((data: { keys?: string[] } | null) => {
      if (data?.keys?.length) recordings.set(lang, new Set(data.keys))
    })
    .catch(() => undefined)
    .finally(() => loadingRecordings.delete(lang))
}

/** True when the current language has recorded lines. */
export function hasRecordings() {
  return (recordings.get(baseLang())?.size ?? 0) > 0
}

function getPlayer() {
  if (!player) {
    player = new Audio()
    player.preload = 'auto'
  }
  return player
}

/* ---- live voice level, so the mouth can follow the real sound ---- */

let analyser: AnalyserNode | null = null
let analyserWired = false
const timeData = new Uint8Array(512)
const freqData = new Uint8Array(256)

function wireAnalyser() {
  if (analyserWired) return
  const ctx = getAudioContext()
  // Only route the voice through Web Audio once the context is running,
  // otherwise the recording would play silently.
  if (!ctx || ctx.state !== 'running') return
  try {
    const source = ctx.createMediaElementSource(getPlayer())
    analyser = ctx.createAnalyser()
    analyser.fftSize = 512
    analyser.smoothingTimeConstant = 0.45
    source.connect(analyser)
    analyser.connect(ctx.destination)
    analyserWired = true
  } catch {
    /* lip-sync falls back to word timing */
  }
}

/**
 * Loudness (0–1) and brightness (0–1, share of high frequencies) of the
 * recording playing right now; null when no recording is playing.
 * Loud → mouth open. Bright (s, e, i) → wide mouth. Dark (o, u) → round.
 */
export function getVoiceLevel(): { level: number; bright: number } | null {
  if (!analyser || !player || player.paused || player.ended) return null
  analyser.getByteTimeDomainData(timeData)
  let sum = 0
  for (let i = 0; i < timeData.length; i += 1) {
    const v = (timeData[i] - 128) / 128
    sum += v * v
  }
  analyser.getByteFrequencyData(freqData)
  let low = 0
  let high = 0
  for (let i = 2; i < 11; i += 1) low += freqData[i]
  for (let i = 22; i < 60; i += 1) high += freqData[i]
  return { level: Math.sqrt(sum / timeData.length), bright: high / (low * 2.5 + high + 1) }
}

/* ---- spoken words, so the mouth can shape each one ---- */

export type SpokenWord = { word: string; ms: number }
const wordListeners = new Set<(word: SpokenWord) => void>()

export function onSpokenWord(fn: (word: SpokenWord) => void) {
  wordListeners.add(fn)
  return () => {
    wordListeners.delete(fn)
  }
}

function emitWord(word: string, ms: number) {
  wordListeners.forEach((fn) => fn({ word, ms }))
}

/** A 50 ms silent WAV, played inside the first click so later audio may autoplay. */
function silentWav() {
  const samples = 400
  const bytes = new Uint8Array(44 + samples)
  const view = new DataView(bytes.buffer)
  const text = (offset: number, value: string) => [...value].forEach((c, i) => view.setUint8(offset + i, c.charCodeAt(0)))
  text(0, 'RIFF')
  view.setUint32(4, 36 + samples, true)
  text(8, 'WAVE')
  text(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, 8000, true)
  view.setUint32(28, 8000, true)
  view.setUint16(32, 1, true)
  view.setUint16(34, 8, true)
  text(36, 'data')
  view.setUint32(40, samples, true)
  bytes.fill(128, 44)
  let binary = ''
  bytes.forEach((b) => (binary += String.fromCharCode(b)))
  return `data:audio/wav;base64,${btoa(binary)}`
}

function pickVoice(voices: SpeechSynthesisVoice[]) {
  const base = norm(wantedLang).slice(0, 2)
  const pool = voices.filter((v) => norm(v.lang).startsWith(base))
  // No voice for this language: return null and let the browser choose by
  // `lang`, rather than reading Arabic with an English voice.
  if (!pool.length) return null
  const score = (v: SpeechSynthesisVoice) => {
    let s = 0
    const index = preferred.findIndex((name) => v.name.includes(name))
    if (index >= 0) s += 100 - index * 5
    if (/natural|neural|online|premium|enhanced/i.test(v.name)) s += 60
    if (/google/i.test(v.name)) s += 20
    if (norm(v.lang) === norm(wantedLang)) s += 8
    // Novelty voices on Apple devices.
    if (/albert|bad news|bells|boing|bubbles|cellos|whisper|zarvox|trinoids|jester|organ|superstar|wobble/i.test(v.name)) s -= 200
    return s
  }
  return [...pool].sort((a, b) => score(b) - score(a))[0] ?? null
}

function refreshVoices() {
  if (!ttsSupported) return
  const voices = window.speechSynthesis.getVoices()
  if (voices.length) chosen = pickVoice(voices)
}

/** Call once on mount. Returns a cleanup function. */
export function initVoices(preferredNames: string[], lang = 'en-US') {
  preferred = preferredNames
  wantedLang = lang
  chosen = null
  loadRecordings('ar')
  loadRecordings('en')
  if (!ttsSupported) return () => {}
  refreshVoices()
  window.speechSynthesis.addEventListener?.('voiceschanged', refreshVoices)
  let tries = 0
  const poll = window.setInterval(() => {
    refreshVoices()
    tries += 1
    if (chosen || tries > 12) window.clearInterval(poll)
  }, 250)
  return () => {
    window.clearInterval(poll)
    window.speechSynthesis.removeEventListener?.('voiceschanged', refreshVoices)
  }
}

/** Must be called synchronously inside a click/tap handler. */
export function unlockSpeech() {
  if (!audioUnlocked && typeof window !== 'undefined') {
    audioUnlocked = true
    const p = getPlayer()
    p.src = silentWav()
    void p.play().catch(() => undefined)
  }
  if (!ttsSupported || unlocked) return
  unlocked = true
  try {
    const u = new SpeechSynthesisUtterance(' ')
    u.volume = 0
    window.speechSynthesis.speak(u)
  } catch {
    /* ignore */
  }
}

/* ---- "silent speech": when the browser has no voice for the language ---- */

let simulating = 0 // number of simulated utterances in flight
let simulationToken = 0

/**
 * True when this browser can actually voice the chosen language.
 * (Chrome on Windows, for example, usually ships no Arabic voice;
 * Microsoft Edge does.) Unknown → assume yes until voices have loaded.
 */
export function canVoice() {
  return hasRecordings() || browserHasVoice()
}

/** True when the browser itself has a voice for the chosen language. */
function browserHasVoice() {
  if (!ttsSupported) return false
  const voices = window.speechSynthesis.getVoices()
  if (!voices.length) return true
  const base = norm(wantedLang).slice(0, 2)
  return voices.some((v) => norm(v.lang).startsWith(base))
}

export function cancelSpeech() {
  simulationToken += 1
  simulating = 0
  stopPlayer?.()
  if (!ttsSupported) return
  lastCancel = performance.now()
  window.speechSynthesis.cancel()
  live.clear()
}

export function isSpeaking() {
  return simulating > 0 || (ttsSupported && window.speechSynthesis.speaking)
}

/**
 * Plays a line "silently": word events fire at a natural reading pace, so the
 * captions light up and the character's mouth talks even without a voice.
 */
async function simulateChunk(text: string, opts: SpeakOptions) {
  const token = simulationToken
  const rate = opts.rate ?? 1
  const words = [...text.matchAll(/\S+/g)]
  simulating += 1
  try {
    for (const match of words) {
      if (token !== simulationToken || (opts.isAlive && !opts.isAlive())) return
      const start = match.index ?? 0
      const ms = (170 + match[0].length * 42) / rate
      emitWord(match[0], ms)
      opts.onWord?.(start, start + match[0].length)
      await new Promise((r) => window.setTimeout(r, ms))
    }
  } finally {
    if (token === simulationToken) simulating = Math.max(0, simulating - 1)
  }
}

type SpeakOptions = {
  rate?: number
  pitch?: number
  onWord?: (start: number, end: number) => void
  isAlive?: () => boolean
}

/**
 * Plays the recording of a line. Word events are spread across the audio by
 * position in the text, so captions light up in step with the voice.
 * Resolves false if the browser refused to play it.
 */
async function playRecorded(text: string, key: string, opts: SpeakOptions) {
  const token = simulationToken
  const p = getPlayer()
  const words = [...text.matchAll(/\S+/g)].map((m) => ({ start: m.index ?? 0, end: (m.index ?? 0) + m[0].length }))
  let played = true
  simulating += 1
  try {
    await new Promise<void>((resolve) => {
      let settled = false
      let next = 0
      const timer = window.setInterval(() => {
        if (token !== simulationToken || (opts.isAlive && !opts.isAlive())) {
          p.pause()
          finish()
          return
        }
        const duration = p.duration
        if (!duration || !Number.isFinite(duration)) return
        const progress = p.currentTime / duration
        while (next < words.length && words[next].start / text.length <= progress + 0.02) {
          emitWord(text.slice(words[next].start, words[next].end), 300)
          opts.onWord?.(words[next].start, words[next].end)
          next += 1
        }
      }, 50)
      const watchdog = window.setTimeout(() => finish(), 30000)
      function finish() {
        if (settled) return
        settled = true
        window.clearInterval(timer)
        window.clearTimeout(watchdog)
        p.onended = null
        p.onerror = null
        if (stopPlayer === stop) stopPlayer = null
        resolve()
      }
      function stop() {
        p.pause()
        finish()
      }
      stopPlayer = stop
      p.onended = () => finish()
      p.onerror = () => {
        played = false
        finish()
      }
      // Route through an analyser so the mouth follows the real sound.
      const ctx = getAudioContext()
      if (ctx?.state === 'suspended') void ctx.resume()
      wireAnalyser()
      p.src = `${import.meta.env.BASE_URL}voice/${baseLang()}/${key}.mp3`
      p.play().catch(() => {
        played = false
        finish()
      })
    })
  } finally {
    if (token === simulationToken) simulating = Math.max(0, simulating - 1)
  }
  return played
}

/** Speaks one short chunk of text and resolves when it ends (or is cancelled). */
export async function speakChunk(text: string, opts: SpeakOptions = {}) {
  // A recorded voice (natural, works in every browser) wins when there is one.
  const key = lineKey(text)
  if (recordings.get(baseLang())?.has(key)) {
    if (await playRecorded(normalizeLine(text), key, opts)) return
    if (opts.isAlive && !opts.isAlive()) return
  }
  if (!browserHasVoice()) {
    await simulateChunk(text, opts)
    return
  }
  const sinceCancel = performance.now() - lastCancel
  if (sinceCancel < 120) await new Promise((r) => window.setTimeout(r, 120 - sinceCancel))
  if (opts.isAlive && !opts.isAlive()) return
  if (!chosen) refreshVoices()

  const synth = window.speechSynthesis
  if (synth.paused) synth.resume()

  await new Promise<void>((resolve) => {
    // Said "Zero", written "Zer0" (same length, so word positions still line up).
    const u = new SpeechSynthesisUtterance(text.replace(/Zer0/g, 'Zero'))
    if (chosen) u.voice = chosen
    u.lang = chosen?.lang ?? wantedLang
    u.rate = opts.rate ?? 1
    u.pitch = opts.pitch ?? 1
    u.volume = 1

    let settled = false
    const words = text.split(/\s+/).length
    const watchdog = window.setTimeout(finish, (words * 0.55) / (opts.rate ?? 1) * 1000 + 5000)

    function finish() {
      if (settled) return
      settled = true
      window.clearTimeout(watchdog)
      live.delete(u)
      resolve()
    }

    u.onboundary = (event) => {
      if (event.name && event.name !== 'word') return
      const length = event.charLength || (text.slice(event.charIndex).match(/^\S+/)?.[0].length ?? 0)
      emitWord(text.slice(event.charIndex, event.charIndex + length), (90 + length * 58) / (opts.rate ?? 1))
      opts.onWord?.(event.charIndex, event.charIndex + length)
    }
    u.onend = finish
    u.onerror = finish

    live.add(u)
    synth.speak(u)
  })
}

export { chunkText } from './voiceKey'
