/** Names of the languages that browsers have none for. */
interface Names {
  /** Short names of the months, January first. */
  months: string[]
  /** Between the day and the month. */
  joint: ' ' | '-'
  units: Partial<Record<Intl.RelativeTimeFormatUnit, string>>
  before: string
  after: string
  now: string
}

const list = (names: string) => names.split(' ')

const ownNames: Record<string, Names> = {
  uz: {
    months: list('yan fev mar apr may iyn iyl avg sen okt noy dek'),
    joint: '-',
    units: { year: 'yil', month: 'oy', day: 'kun', hour: 'soat', minute: 'daqiqa' },
    before: 'oldin',
    after: 'keyin',
    now: 'hozirgina',
  },
  kk: {
    months: list('қаң ақп нау сәу мам мау шіл там қыр қаз қар жел'),
    joint: ' ',
    units: { year: 'жыл', month: 'ай', day: 'күн', hour: 'сағат', minute: 'минут' },
    before: 'бұрын',
    after: 'кейін',
    now: 'жаңа ғана',
  },
  ky: {
    months: list('янв фев мар апр май июн июл авг сен окт ноя дек'),
    joint: '-',
    units: { year: 'жыл', month: 'ай', day: 'күн', hour: 'саат', minute: 'мүнөт' },
    before: 'мурун',
    after: 'кийин',
    now: 'азыр эле',
  },
  tg: {
    months: list('янв фев мар апр май июн июл авг сен окт ноя дек'),
    joint: ' ',
    units: { year: 'сол', month: 'моҳ', day: 'рӯз', hour: 'соат', minute: 'дақиқа' },
    before: 'пеш',
    after: 'баъд',
    now: 'ҳозир',
  },
}

export const namesOf = (locale: string): Names | undefined => ownNames[locale]
