/**
 * Lists every line the lightning character can say in a language, split into
 * the same sentence chunks the site speaks, with the file key for each.
 *
 *   node scripts/voice-lines.ts ar > voice-lines.ar.json
 *
 * `scripts/make_voice.py` turns that list into MP3 files in public/voice/<lang>/.
 * Re-run both whenever the Arabic content changes.
 */
import * as ar from '../src/data/content.ar.ts'
import { chunkText, lineKey, normalizeLine } from '../src/lib/voiceKey.ts'

const pack = ar
const texts = new Set<string>()
const add = (value: unknown) => {
  if (typeof value === 'string') {
    // Only real sentences with Arabic in them (skip ids, URLs, tech names).
    if (/[؀-ۿ]/.test(value) && value.length >= 2) texts.add(value)
    return
  }
  if (Array.isArray(value)) value.forEach(add)
  else if (value && typeof value === 'object') Object.values(value).forEach(add)
}

// Every string in the content (click-to-listen reads these).
for (const value of Object.values(pack)) add(value)

// Lines the components build by combining strings, exactly as they do.
const { site, about, ui, products, enterpriseSystems, introStory, voiceTour } = pack
add(site.heroHeadline.join(' '))
add(`${about.headline[0]} ${about.headline[1]} ${about.headline[2]}`)
for (const pair of [ui.skills.title, ui.systems.title, ui.frappe.title, ui.projects.title, ui.process.title]) add(pair.join(' '))
add(ui.contact.title.join(' '))
add(`${ui.gate.great} ${ui.gate.question}`)
for (const p of products) add(`${p.title}. ${p.kind}, ${p.status.toLowerCase()}. ${p.description}`)
for (const s of enterpriseSystems) add(`${s.title}. ${s.summary}`)
for (const c of introStory) add(c.voice ?? `${c.title} ${c.body}`)
for (const s of voiceTour.segments) add(s.text)

const lines = new Map<string, string>()
for (const text of texts) {
  for (const chunk of chunkText(text)) {
    const line = normalizeLine(chunk)
    if (/[؀-ۿ]/.test(line)) lines.set(lineKey(line), line)
  }
}

process.stdout.write(
  JSON.stringify(
    [...lines].map(([key, text]) => ({ key, text })),
    null,
    1,
  ),
)
