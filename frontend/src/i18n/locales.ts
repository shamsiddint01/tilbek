/** The languages of the site, in the order of the language menu. The names are never translated. */
export const locales = [
  { code: 'uz', name: 'O‘zbekcha' },
  { code: 'en', name: 'English' },
  { code: 'ru', name: 'Русский' },
  { code: 'ar', name: 'العربية' },
  { code: 'tr', name: 'Türkçe' },
  { code: 'kk', name: 'Қазақша' },
  { code: 'ky', name: 'Кыргызча' },
  { code: 'tg', name: 'Тоҷикӣ' },
  { code: 'fa', name: 'فارسی' },
  { code: 'hi', name: 'हिन्दी' },
  { code: 'zh', name: '中文' },
  { code: 'ko', name: '한국어' },
  { code: 'es', name: 'Español' },
  { code: 'fr', name: 'Français' },
  { code: 'de', name: 'Deutsch' },
] as const

export type LocaleCode = (typeof locales)[number]['code']

export const localeOptions = locales.map(({ code, name }) => ({ value: code, label: name }))

export function isSupportedLocale(value: string): value is LocaleCode {
  return locales.some(({ code }) => code === value)
}

/**
 * The name to give the browser for numbers and dates. Arabic and Persian use the
 * digits that the texts have; browsers often lack Uzbek, Kazakh, Kyrgyz and Tajik,
 * whose numbers look like the Russian ones.
 */
export function intlLocale(locale?: string): string | undefined {
  const names: Record<string, string> = {
    ar: 'ar-u-nu-latn',
    fa: 'fa-u-ca-gregory-nu-latn',
    uz: 'ru',
    kk: 'ru',
    ky: 'ru',
    tg: 'ru',
  }
  return locale && (names[locale] ?? locale)
}
