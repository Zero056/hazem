/**
 * Language-aware content entry point.
 *
 * Components import from here exactly as before. The exports are live
 * bindings: `setContentLang('ar')` swaps every one of them to the Arabic
 * content, and the app re-mounts its content tree so everything re-reads.
 *
 * English lives in `content.en.ts`, Arabic in `content.ar.ts` — edit those.
 */
import * as en from './content.en'
import * as ar from './content.ar'

export type {
  NavItem,
  SkillGroup,
  SystemKind,
  EnterpriseSystem,
  FrappePillar,
  Product,
  VoiceSegment,
  StoryChapter,
} from './content.en'

export type Lang = 'en' | 'ar'

const packs = { en, ar }

export let lang: Lang = 'en'
export let site = en.site
export let about = en.about
export let skillGroups = en.skillGroups
export let enterpriseSystems = en.enterpriseSystems
export let frappePillars = en.frappePillars
export let products = en.products
export let processSteps = en.processSteps
export let voiceTour = en.voiceTour
export let introStory = en.introStory
export let ui = en.ui

export function setContentLang(next: Lang) {
  const pack = packs[next]
  lang = next
  site = pack.site
  about = pack.about
  skillGroups = pack.skillGroups
  enterpriseSystems = pack.enterpriseSystems
  frappePillars = pack.frappePillars
  products = pack.products
  processSteps = pack.processSteps
  voiceTour = pack.voiceTour
  introStory = pack.introStory
  ui = pack.ui
}
