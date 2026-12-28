import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { account } from './account'
import { activity } from './activity'
import { atlas } from './atlas'
import { games } from './games'
import { habit } from './habit'
import { profile } from './profile'
import { resources as baseResources } from './resources'
import { review } from './review'
import { welcome } from './welcome'
import { word } from './word'

const resources = {
  uz: { translation: { ...baseResources.uz.translation, account: account.uz, word: word.uz, review: review.uz, activity: activity.uz, atlas: atlas.uz, profile: profile.uz, welcome: welcome.uz, habit: habit.uz, games: games.uz } },
  en: { translation: { ...baseResources.en.translation, account: account.en, word: word.en, review: review.en, activity: activity.en, atlas: atlas.en, profile: profile.en, welcome: welcome.en, habit: habit.en, games: games.en } },
  ru: { translation: { ...baseResources.ru.translation, account: account.ru, word: word.ru, review: review.ru, activity: activity.ru, atlas: atlas.ru, profile: profile.ru, welcome: welcome.ru, habit: habit.ru, games: games.ru } },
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
