import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { account } from './account'
import { resources as baseResources } from './resources'

const resources = {
  uz: { translation: { ...baseResources.uz.translation, account: account.uz } },
  en: { translation: { ...baseResources.en.translation, account: account.en } },
  ru: { translation: { ...baseResources.ru.translation, account: account.ru } },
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
  defaultNS: 'translation',
  interpolation: {
    escapeValue: false,
  },
  react: {
    useSuspense: false,
  },
})

export default i18n
