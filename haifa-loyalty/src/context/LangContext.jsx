import { createContext, useContext, useState, useEffect } from 'react'
import { translations, LANG_KEY } from '../i18n'

const LangContext = createContext({})
export const useLang = () => useContext(LangContext)

export function LangProvider({ children }) {
  const [lang, setLangState] = useState(() => localStorage.getItem(LANG_KEY) || 'en')
  const t = translations[lang]

  function setLang(l) {
    setLangState(l)
    localStorage.setItem(LANG_KEY, l)
    document.documentElement.dir  = translations[l].dir
    document.documentElement.lang = translations[l].lang
    document.body.style.fontFamily = translations[l].font
  }

  useEffect(() => {
    document.documentElement.dir  = t.dir
    document.documentElement.lang = t.lang
    document.body.style.fontFamily = t.font
    // Load Arabic font
    if (lang === 'ar' && !document.getElementById('cairo-font')) {
      const link = document.createElement('link')
      link.id   = 'cairo-font'
      link.rel  = 'stylesheet'
      link.href = 'https://fonts.googleapis.com/css2?family=Cairo:wght@300;400;500;600&display=swap'
      document.head.appendChild(link)
    }
  }, [lang])

  return (
    <LangContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LangContext.Provider>
  )
}

// Language toggle button component
export function LangToggle() {
  const { lang, setLang } = useLang()
  return (
    <button
      onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}
      style={{
        background: 'rgba(255,255,255,0.15)', border: 'none', borderRadius: 8,
        padding: '5px 12px', color: '#fff', fontSize: 13, fontWeight: 500,
        cursor: 'pointer', letterSpacing: 0.3
      }}
    >
      {lang === 'en' ? 'عربي' : 'EN'}
    </button>
  )
}
