import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import uz from './locales/uz.json'
import { isSupportedLocale } from './locales'
import type { LocaleCode } from './locales'

/** Each language is its own file, so a visitor downloads only the chosen one. */
const texts = import.meta.glob<Record<string, unknown>>(['./locales/*.json', '!./locales/uz.json'], {
  import: 'default',
})

/** Letters that the site's own fonts lack. Chinese and Korean use the device's fonts. */
const fonts: Partial<Record<LocaleCode, () => Promise<unknown>>> = {
  ar: () => import('@fontsource-variable/noto-sans-arabic'),
  fa: () => import('@fontsource-variable/noto-sans-arabic'),
  hi: () => import('@fontsource-variable/noto-sans-devanagari'),
  kk: () => import('@fontsource-variable/roboto-condensed'),
  ky: () => import('@fontsource-variable/roboto-condensed'),
  tg: () => import('@fontsource-variable/roboto-condensed'),
}

const localeStorageKey = 'blackpearl.locale'

export function getStoredLocale(): LocaleCode | null {
  try {
    const value = window.localStorage.getItem(localeStorageKey)
    return value && isSupportedLocale(value) ? value : null
  } catch {
    return null
  }
}

/** The language asked for last. A slower download of an earlier one must not win. */
let wanted: LocaleCode = 'uz'

/** Downloads a language and switches to it. Without a connection the old one stays. */
export async function showLocale(locale: LocaleCode) {
  wanted = locale
  try {
    // A missing font is no reason to keep the wrong language.
    void fonts[locale]?.().catch(() => undefined)
    if (!i18n.hasResourceBundle(locale, 'translation')) {
      i18n.addResourceBundle(locale, 'translation', await texts[`./locales/${locale}.json`]())
    }
    if (wanted === locale) await i18n.changeLanguage(locale)
  } catch {
    if (wanted === locale) wanted = i18n.language as LocaleCode
  }
}

/** The user's own choice; it wins over the platform default. */
export function chooseLocale(locale: LocaleCode) {
  try {
    window.localStorage.setItem(localeStorageKey, locale)
  } catch {
    // Storage can be unavailable; the choice then lasts until reload.
  }
  void showLocale(locale)
}

// Runs before the page draws itself in the new language.
i18n.on('languageChanged', (locale) => {
  document.documentElement.lang = locale
  document.documentElement.dir = i18n.dir(locale)
})

void i18n.use(initReactI18next).init({
  resources: { uz: { translation: uz } },
  lng: 'uz',
  fallbackLng: 'uz',
  defaultNS: 'translation',
  interpolation: {
    // Not for safety, React does that. In a right-to-left sentence a name such as
    // "@ali" or an English word keeps its own direction between these two marks.
    escape: (value: string) => (i18n.dir() === 'rtl' ? `\u2068${value}\u2069` : value),
  },
  react: {
    useSuspense: false,
  },
})

/** Resolves when the visitor's language is ready, so the page doesn't start in another one. */
export const localeReady = showLocale(getStoredLocale() ?? 'uz')

export default i18n
