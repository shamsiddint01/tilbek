import { intlLocale } from '../i18n/locales'

/** Names of the languages that browsers have none for. Weeks start on Sunday, like `getDay`. */
interface Names {
  weekdays: string[]
  weekdaysShort: string[]
  months: string[]
  /** Between the day and the month. */
  joint: ' ' | '-'
}

const list = (names: string) => names.split(' ')

const ownNames: Record<string, Names> = {
  uz: {
    weekdays: list('yakshanba dushanba seshanba chorshanba payshanba juma shanba'),
    weekdaysShort: list('Ya Du Se Ch Pa Ju Sh'),
    months: list('yanvar fevral mart aprel may iyun iyul avgust sentabr oktabr noyabr dekabr'),
    joint: '-',
  },
  kk: {
    weekdays: list('жексенбі дүйсенбі сейсенбі сәрсенбі бейсенбі жұма сенбі'),
    weekdaysShort: list('Жс Дс Сс Ср Бс Жм Сб'),
    months: list('қаңтар ақпан наурыз сәуір мамыр маусым шілде тамыз қыркүйек қазан қараша желтоқсан'),
    joint: ' ',
  },
  ky: {
    weekdays: list('жекшемби дүйшөмбү шейшемби шаршемби бейшемби жума ишемби'),
    weekdaysShort: list('Жк Дш Шш Шр Бш Жм Иш'),
    months: list('январь февраль март апрель май июнь июль август сентябрь октябрь ноябрь декабрь'),
    joint: '-',
  },
  tg: {
    weekdays: list('якшанбе душанбе сешанбе чоршанбе панҷшанбе ҷумъа шанбе'),
    weekdaysShort: list('Яш Дш Сш Чш Пш Ҷм Шн'),
    months: list('январ феврал март апрел май июн июл август сентябр октябр ноябр декабр'),
    joint: ' ',
  },
}

const namesOf = (locale?: string) => ownNames[locale?.split('-')[0] ?? '']

/** "Friday, December 25" in the site's language. */
export function formatLongDate(date: Date, locale?: string): string {
  const names = namesOf(locale)
  if (names) {
    return `${names.weekdays[date.getDay()]}, ${date.getDate()}${names.joint}${names.months[date.getMonth()]}`
  }
  return new Intl.DateTimeFormat(intlLocale(locale), {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(date)
}

/** "25 December 2026", or "25.12.2026" where the browser has no month names. */
export function formatFullDate(value: string, locale: string): string {
  const date = new Date(value)
  if (namesOf(locale)) {
    const parts = [date.getDate(), date.getMonth() + 1].map((part) => String(part).padStart(2, '0'))
    return [...parts, date.getFullYear()].join('.')
  }
  return date.toLocaleDateString(locale === 'en' ? 'en-GB' : intlLocale(locale), {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

/** "2026-12-25" as midnight here, not in UTC. */
export function parseDay(value: string): Date {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day)
}

/** "Dec 21" in the site's language. */
export function formatShortDate(date: Date, locale?: string): string {
  const names = namesOf(locale)
  if (names) {
    return `${date.getDate()}${names.joint}${names.months[date.getMonth()].slice(0, 3)}`
  }
  return new Intl.DateTimeFormat(intlLocale(locale), { month: 'short', day: 'numeric' }).format(date)
}

/** "Mon" in the site's language. */
export function formatWeekday(date: Date, locale?: string): string {
  const names = namesOf(locale)
  if (names) return names.weekdaysShort[date.getDay()]
  return new Intl.DateTimeFormat(intlLocale(locale), { weekday: 'short' }).format(date)
}
