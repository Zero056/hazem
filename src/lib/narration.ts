/**
 * Tiny coordination bus between the two speakers on the page — the scroll
 * story (IntroStory) and the lightning narrator orb — so only one ever talks.
 */

export type Speaker = 'story' | 'narrator'

let owner: Speaker | null = null
const stoppers = new Map<Speaker, () => void>()

/** Take the microphone; whoever had it is stopped first. */
export function claim(who: Speaker) {
  if (owner && owner !== who) stoppers.get(owner)?.()
  owner = who
}

export function release(who: Speaker) {
  if (owner === who) owner = null
}

export function registerStopper(who: Speaker, stop: () => void) {
  stoppers.set(who, stop)
  return () => {
    stoppers.delete(who)
  }
}

/* ---- where the lightning character should stand ---- */

const anchors: Partial<Record<Speaker, Element | null>> = {}

/** Pin the character beside an element (null to release). The narrator outranks the story. */
export function setAnchor(who: Speaker, el: Element | null) {
  anchors[who] = el
}

export function getAnchor(): Element | null {
  const el = anchors.narrator ?? anchors.story ?? null
  return el && el.isConnected ? el : null
}

/* ---- is the character talking? ---- */

/*
 * Set by whoever is "speaking" (the gate, the story, the narrator) for as long
 * as a line is being said or captioned. The mouth follows this, so it talks
 * even when a browser voice is missing or silent.
 */
const talkers = new Set<string>()

export function setTalking(who: string, on: boolean) {
  if (on) talkers.add(who)
  else talkers.delete(who)
}

export function isTalking() {
  return talkers.size > 0
}

/* ---- the character's emotions ---- */

export type Mood = 'neutral' | 'happy' | 'excited' | 'proud' | 'curious' | 'love' | 'surprised' | 'sleepy' | 'wink'

const contextMoods: Partial<Record<Speaker, Mood | null>> = {}
let flash: { mood: Mood; until: number } | null = null

/** The mood that fits what is being presented right now (null to clear). */
export function setContextMood(who: Speaker, mood: Mood | null) {
  contextMoods[who] = mood
}

/** A short reaction (surprise at a strike, joy at a click…). */
export function flashMood(mood: Mood, ms = 1200) {
  flash = { mood, until: performance.now() + ms }
}

export function currentMood(now = performance.now()): Mood | null {
  if (flash && now < flash.until) return flash.mood
  return contextMoods.narrator ?? contextMoods.story ?? null
}

/* ---- energy pulses: make the character talk with whoever is speaking ---- */

const pulseListeners = new Set<(amount: number) => void>()

export function emitPulse(amount: number) {
  pulseListeners.forEach((fn) => fn(amount))
}

export function onPulse(fn: (amount: number) => void) {
  pulseListeners.add(fn)
  return () => {
    pulseListeners.delete(fn)
  }
}

/* ---- story playback state, mirrored on the orb ---- */

const storyListeners = new Set<(playing: boolean) => void>()
let storyPlaying = false

export function setStoryPlaying(playing: boolean) {
  storyPlaying = playing
  storyListeners.forEach((fn) => fn(playing))
}

export function isStoryPlaying() {
  return storyPlaying
}

export function onStoryPlaying(fn: (playing: boolean) => void) {
  storyListeners.add(fn)
  return () => {
    storyListeners.delete(fn)
  }
}

/** Starts the introduction (call inside a click so audio may play). */
export function startTour() {
  window.dispatchEvent(new Event('hazem:tour'))
}

export function stopStory() {
  window.dispatchEvent(new Event('hazem:story-stop'))
}

/** After the intro story finishes, the orb continues the tour through the work. */
export function continueTour() {
  window.dispatchEvent(new Event('hazem:tour-continue'))
}
