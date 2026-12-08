import { useEffect, useState } from 'react'
import { VolumeX } from 'lucide-react'
import { ui } from '../../data/portfolio'
import { canVoice } from '../../lib/voice'

/**
 * Shown only when this browser has no voice for the chosen language (common
 * for Arabic in Chrome). The character still "talks" through captions.
 */
export default function NoVoiceHint({ className = '' }: { className?: string }) {
  const [missing, setMissing] = useState(false)

  useEffect(() => {
    // Voices load asynchronously; check a few times.
    const check = () => setMissing(!canVoice())
    check()
    const timers = [400, 1200, 2500].map((ms) => window.setTimeout(check, ms))
    return () => timers.forEach((t) => window.clearTimeout(t))
  }, [])

  if (!missing) return null
  return (
    <p
      dir={ui.dir}
      className={`flex items-start gap-2 rounded-xl border border-gold/20 bg-gold/[0.06] px-3 py-2 text-start text-[12px] leading-relaxed text-paper/80 ${className}`}
    >
      <VolumeX size={14} className="mt-0.5 shrink-0 text-gold" />
      <span>{ui.buddy.noVoice}</span>
    </p>
  )
}
