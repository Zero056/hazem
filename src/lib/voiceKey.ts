/**
 * Stable file name for a spoken line, shared by the site (to find a
 * recording) and by `scripts/voice-lines.ts` (to create one).
 */

export function normalizeLine(text: string) {
  return text.replace(/\s+/g, ' ').trim()
}

/** FNV-1a 32-bit hash of the normalized line, as 8 hex characters. */
export function lineKey(text: string) {
  const s = normalizeLine(text)
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(16).padStart(8, '0')
}

/** Splits text into natural, short chunks (sentences; long ones at commas). */
export function chunkText(text: string) {
  const sentences = (text.match(/[^.!?؟]+[.!?؟]+["')\]»]*\s*|[^.!?؟]+$/g) ?? [text]).map((s) => s.trim()).filter(Boolean)
  const out: string[] = []
  for (const sentence of sentences) {
    if (sentence.length <= 220) {
      out.push(sentence)
      continue
    }
    // Very long sentences stall some engines; break at commas.
    let current = ''
    const parts = sentence.split(/([,،])\s+/).reduce<string[]>((acc, part, i) => {
      // keep each comma (Latin or Arabic) attached to the phrase before it
      if (i % 2 === 1) acc[acc.length - 1] += part
      else acc.push(part)
      return acc
    }, [])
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
