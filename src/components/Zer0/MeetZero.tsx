import { useRef } from 'react'
import { Zap } from 'lucide-react'
import { ui } from '../../data/portfolio'
import { flashMood, startTour } from '../../lib/narration'
import { unlockSpeech } from '../../lib/voice'
import { ensureSound } from '../../lib/electricSound'
import Reveal from '../animations/Reveal'
import LightningFigure, { newDrive } from '../Voice/LightningFigure'
import ZeroMark from '../Voice/ZeroMark'

/**
 * "Meet Zer0": explains the character — who it is, why it is a Z and a 0 in
 * one stroke, and what its face is made of — next to a live Zer0.
 */
export default function MeetZero() {
  const drive = useRef(newDrive('happy'))

  const showAround = () => {
    unlockSpeech()
    ensureSound()
    flashMood('excited', 1400)
    startTour()
  }

  return (
    <section id="zer0" className="section pt-0" aria-labelledby="zer0-title">
      <div className="container-page">
        <div className="panel noise relative overflow-hidden rounded-[28px] p-6 sm:p-10">
          <div className="pointer-events-none absolute inset-0 grid-bg opacity-[0.16]" />
          <div
            className="pointer-events-none absolute -right-20 -top-24 h-80 w-80 rounded-full blur-3xl"
            style={{ background: 'radial-gradient(circle, rgba(59,201,255,0.22), transparent 65%)' }}
          />

          <div className="relative grid items-center gap-10 lg:grid-cols-[0.8fr_1.2fr]">
            <Reveal>
              <div className="flex flex-col items-center" data-no-speak>
                <div
                  onMouseEnter={() => (drive.current.mood = 'happy')}
                  onMouseLeave={() => (drive.current.mood = 'neutral')}
                >
                  <LightningFigure drive={drive} scale={1.15} />
                </div>
                <ZeroMark className="mt-3 text-3xl" withArabic />
              </div>
            </Reveal>

            <div>
              <Reveal>
                <p className="eyebrow flex items-center gap-2">
                  <Zap size={12} className="electric-flicker fill-accent/40 text-accent" />
                  {ui.zer0.label}
                </p>
              </Reveal>
              <Reveal delay={0.06}>
                <h2 id="zer0-title" className="display-2 mt-4 text-paper">
                  {ui.zer0.title[0]} <span className="serif-accent text-gradient">{ui.zer0.title[1]}</span>
                </h2>
              </Reveal>

              <div className="mt-6 space-y-3">
                {ui.zer0.body.map((line, i) => (
                  <Reveal key={line} delay={0.1 + i * 0.05}>
                    <p className={i === 0 ? 'text-lg leading-relaxed text-paper/90' : 'text-[15px] leading-relaxed text-muted'}>
                      {line}
                    </p>
                  </Reveal>
                ))}
              </div>

              <Reveal delay={0.3}>
                <ul className="mt-7 flex flex-wrap gap-2">
                  {ui.zer0.traits.map((trait) => (
                    <li key={trait} className="chip text-paper/75">
                      {trait}
                    </li>
                  ))}
                </ul>
              </Reveal>

              <Reveal delay={0.36}>
                <button type="button" onClick={showAround} className="btn btn-primary group mt-8">
                  <Zap size={15} className="fill-current transition-transform duration-300 group-hover:scale-125" />
                  {ui.zer0.cta}
                </button>
              </Reveal>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
