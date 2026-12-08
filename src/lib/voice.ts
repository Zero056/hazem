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

export const ttsSupported =
  typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window

let chosen: SpeechSynthesisVoice | null = null
let preferred: string[] = []
let unlocked = false
let lastCancel = 0
const live = new Set<SpeechSynthesisUtterance>()

function pickVoice(voices: SpeechSynthesisVoice[]) {
  const english = voices.filter((v) => /^en([-_]|$)/i.test(v.lang))
  const pool = english.length ? english : voices
  const score = (v: SpeechSynthesisVoice) => {
    let s = 0
    const index = preferred.findIndex((name) => v.name.includes(name))
    if (index >= 0) s += 100 - index * 5
    if (/natural|neural|online|premium|enhanced/i.test(v.name)) s += 60
    if (/google/i.test(v.name)) s += 20
    if (/^en[-_](US|GB)/i.test(v.lang)) s += 8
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
export function initVoices(preferredNames: string[]) {
  preferred = preferredNames
  if (!ttsSupported) return () => {}
  refreshVoices()
  window.speechSynthesis.addEventListener?.('voiceschanged', refreshVoices)
  let tries = 0
  const poll = window.setInterval(() => {
    refreshVoices()
    tries += 1
    if (chosen || tries > 20) window.clearInterval(poll)
  }, 250)
  return () => {
    window.clearInterval(poll)
    window.speechSynthesis.removeEventListener?.('voiceschanged', refreshVoices)
  }
}

/** Must be called synchronously inside a click/tap handler. */
export function unlockSpeech() {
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

export function cancelSpeech() {
  if (!ttsSupported) return
  lastCancel = performance.now()
  window.speechSynthesis.cancel()
  live.clear()
}

export function isSpeaking() {
  return ttsSupported && window.speechSynthesis.speaking
}

type SpeakOptions = {
  rate?: number
  pitch?: number
  onWord?: (start: number, end: number) => void
  isAlive?: () => boolean
}

/** Speaks one short chunk of text and resolves when it ends (or is cancelled). */
export async function speakChunk(text: string, opts: SpeakOptions = {}) {
  if (!ttsSupported) return
  const sinceCancel = performance.now() - lastCancel
  if (sinceCancel < 120) await new Promise((r) => window.setTimeout(r, 120 - sinceCancel))
  if (opts.isAlive && !opts.isAlive()) return
  if (!chosen) refreshVoices()

  const synth = window.speechSynthesis
  if (synth.paused) synth.resume()

  await new Promise<void>((resolve) => {
    const u = new SpeechSynthesisUtterance(text)
    if (chosen) u.voice = chosen
    u.lang = chosen?.lang ?? 'en-US'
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
      opts.onWord?.(event.charIndex, event.charIndex + length)
    }
    u.onend = finish
    u.onerror = finish

    live.add(u)
    synth.speak(u)
  })
}

/** Splits text into natural, short chunks (sentences; long ones at commas). */
export function chunkText(text: string) {
  const sentences = (text.match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g) ?? [text]).map((s) => s.trim()).filter(Boolean)
  const out: string[] = []
  for (const sentence of sentences) {
    if (sentence.length <= 220) {
      out.push(sentence)
      continue
    }
    // Very long sentences stall some engines; break at commas.
    let current = ''
    const parts = sentence.split(/,\s+/).map((p, i, all) => (i < all.length - 1 ? `${p},` : p))
    for (const part of parts) {
      if ((current + ' ' + part).trim().length > 200 && current) {
        out.push(current.trim())
        current = part
      } else {
        current = `${current} ${part}`
      }
    }
    if (current.trim()) out.push(current.trim())
  }
  return out
}
