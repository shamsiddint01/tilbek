// Browsers have no Uzbek month and weekday names.
const uzWeekdays = ['yakshanba', 'dushanba', 'seshanba', 'chorshanba', 'payshanba', 'juma', 'shanba']
const uzMonths = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr']

/** "Friday, December 25" in the site's language. */
export function formatLongDate(date: Date, locale?: string): string {
  if (locale?.startsWith('uz')) {
    return `${uzWeekdays[date.getDay()]}, ${date.getDate()}-${uzMonths[date.getMonth()]}`
  }
  return new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(date)
}

/** "2026-12-25" as midnight here, not in UTC. */
export function parseDay(value: string): Date {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day)
}

/** "Dec 21" in the site's language. */
export function formatShortDate(date: Date, locale?: string): string {
  if (locale?.startsWith('uz')) {
    return `${date.getDate()}-${uzMonths[date.getMonth()].slice(0, 3)}`
  }
  return new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' }).format(date)
}

/** "Mon" in the site's language. */
export function formatWeekday(date: Date, locale?: string): string {
  if (locale?.startsWith('uz')) {
    const name = uzWeekdays[date.getDay()]
    return name[0].toUpperCase() + name[1]
  }
  return new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(date)
}
