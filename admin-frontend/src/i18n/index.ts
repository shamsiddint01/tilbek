import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { adminEn } from './admin-en'
import { adminRu } from './admin-ru'
import { adminUz } from './admin-uz'
import { atlas } from './atlas'
import { base } from './base'
import { logs } from './logs'
import { words } from './words'

const resources = {
  uz: { translation: { ...base.uz, sa: adminUz, words: words.uz, logs: logs.uz, atlas: atlas.uz } },
  en: { translation: { ...base.en, sa: adminEn, words: words.en, logs: logs.en, atlas: atlas.en } },
  ru: { translation: { ...base.ru, sa: adminRu, words: words.ru, logs: logs.ru, atlas: atlas.ru } },
}

const localeStorageKey = 'blackpearl.locale'

export function getStoredLocale(): string | null {
  try {
    const value = window.localStorage.getItem(localeStorageKey)
    return value && value in resources ? value : null
  } catch {
    return null
  }
}

/** The user's own choice; it wins over the platform default. */
export function chooseLocale(locale: string) {
  try {
    window.localStorage.setItem(localeStorageKey, locale)
  } catch {
    // Storage can be unavailable; the choice then lasts until reload.
  }
  void i18n.changeLanguage(locale)
}

void i18n.use(initReactI18next).init({
  resources,
  lng: getStoredLocale() ?? 'uz',
  fallbackLng: 'uz',
  interpolation: { escapeValue: false },
  react: { useSuspense: false },
})

export default i18n
