import { createContext, useContext } from 'react'
import { setContentLang, type Lang } from './data/portfolio'

const KEY = 'hazem:lang'

/** ?lang=ar in the URL wins, then the visitor's last choice, then the browser language. */
export function detectLang(): Lang {
  try {
    const fromUrl = new URLSearchParams(window.location.search).get('lang')
    if (fromUrl === 'ar' || fromUrl === 'en') return fromUrl
    const saved = window.localStorage.getItem(KEY)
    if (saved === 'ar' || saved === 'en') return saved
  } catch {
    /* storage unavailable */
  }
  return navigator.language?.toLowerCase().startsWith('ar') ? 'ar' : 'en'
}

/** Switches content, document language and direction (RTL for Arabic). */
export function applyLang(next: Lang) {
  setContentLang(next)
  const html = document.documentElement
  html.lang = next
  html.dir = next === 'ar' ? 'rtl' : 'ltr'
  try {
    window.localStorage.setItem(KEY, next)
  } catch {
    /* storage unavailable */
  }
}

export const LangContext = createContext<{ lang: Lang; setLang: (lang: Lang) => void }>({
  lang: 'en',
  setLang: () => undefined,
})

export const useLang = () => useContext(LangContext)
