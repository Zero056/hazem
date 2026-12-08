import { Fragment, useCallback, useEffect, useMemo, useState } from 'react'
import Background from './components/Background'
import ScrollProgress from './components/ScrollProgress'
import Cursor from './components/Cursor/Cursor'
import Loader from './components/Loader/Loader'
import Navbar from './components/Navbar/Navbar'
import Hero from './components/Hero/Hero'
import IntroStory from './components/Story/IntroStory'
import About from './components/About/About'
import Skills from './components/Skills/Skills'
import Enterprise from './components/Enterprise/Enterprise'
import FrappeStack from './components/Frappe/FrappeStack'
import Projects from './components/Projects/Projects'
import Process from './components/Process/Process'
import Contact from './components/Contact/Contact'
import MeetZero from './components/Zer0/MeetZero'
import Footer from './components/Footer/Footer'
import ElectricLayer from './components/Electric/ElectricLayer'
import LightningNarrator from './components/Voice/LightningNarrator'
import { setScrollLocked, useLenis } from './hooks/useLenis'
import { LangContext, applyLang, detectLang } from './i18n'
import type { Lang } from './data/portfolio'

const INTRO_KEY = 'hazem:intro-complete'

function hasSeenIntro() {
  try {
    return window.sessionStorage.getItem(INTRO_KEY) === '1'
  } catch {
    return false
  }
}

export default function App() {
  const [introDone, setIntroDone] = useState(hasSeenIntro)
  const [lang, setLangState] = useState<Lang>(() => {
    const initial = detectLang()
    applyLang(initial)
    return initial
  })
  const setLang = useCallback((next: Lang) => {
    applyLang(next) // swap content before React re-renders
    setLangState(next)
  }, [])
  const langValue = useMemo(() => ({ lang, setLang }), [lang, setLang])
  useLenis()

  useEffect(() => {
    setScrollLocked(!introDone)
    if (!introDone) return
    try {
      window.sessionStorage.setItem(INTRO_KEY, '1')
    } catch {
      /* storage can be unavailable; the intro simply replays */
    }
  }, [introDone])

  const finishIntro = useCallback(() => setIntroDone(true), [])

  return (
    <LangContext.Provider value={langValue}>
      <a href="#main" className="skip-link">
        Skip to content
      </a>

      <Background />
      <ScrollProgress />
      <Cursor />
      <ElectricLayer />

      {introDone ? null : <Loader onComplete={finishIntro} />}

      {/* Re-mount the content when the language changes so everything re-reads it. */}
      <Fragment key={lang}>
      <Navbar ready={introDone} />

      <main id="main">
        <Hero ready={introDone} />
        <IntroStory />
        <About />
        <Skills />
        <Enterprise />
        <FrappeStack />
        <Projects />
        <Process />
        <MeetZero />
        <Contact />
      </main>

      <Footer />
      <LightningNarrator ready={introDone} />
      </Fragment>
    </LangContext.Provider>
  )
}
