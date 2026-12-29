// The page has to speak the visitor's language without downloading anything.
const texts = {
  en: ['You are offline', 'The page opens by itself when the connection is back.', 'Try again'],
  ru: ['Нет подключения к интернету', 'Страница откроется сама, когда связь появится.', 'Попробовать снова'],
  ar: ['لا يوجد اتصال بالإنترنت', 'ستُفتح الصفحة تلقائيًا عند عودة الاتصال.', 'أعد المحاولة'],
  tr: ['İnternet bağlantısı yok', 'Bağlantı geri geldiğinde sayfa kendiliğinden açılır.', 'Tekrar dene'],
  kk: ['Интернет байланысы жоқ', 'Байланыс қалпына келгенде бет өзі ашылады.', 'Қайта көру'],
  ky: ['Интернет байланышы жок', 'Байланыш калыбына келгенде барак өзү ачылат.', 'Кайра аракет кылуу'],
  tg: ['Пайвасти интернет нест', 'Вақте ки пайваст барқарор шавад, саҳифа худаш кушода мешавад.', 'Аз нав кӯшиш кунед'],
  fa: ['اتصال اینترنت برقرار نیست', 'با برقراری دوبارهٔ اتصال، صفحه خودش باز می‌شود.', 'تلاش دوباره'],
  hi: ['इंटरनेट कनेक्शन नहीं है', 'कनेक्शन वापस आने पर पेज अपने आप खुल जाएगा।', 'फिर कोशिश करें'],
  zh: ['没有网络连接', '恢复连接后，页面会自动打开。', '重试'],
  ko: ['인터넷에 연결되어 있지 않습니다', '연결이 돌아오면 페이지가 저절로 열립니다.', '다시 시도'],
  es: ['No hay conexión a internet', 'La página se abrirá sola cuando vuelva la conexión.', 'Reintentar'],
  fr: ['Pas de connexion internet', 'La page s’ouvrira toute seule au retour de la connexion.', 'Réessayer'],
  de: ['Keine Internetverbindung', 'Die Seite öffnet sich von selbst, sobald die Verbindung wieder da ist.', 'Erneut versuchen'],
}

const locale = localStorage.getItem('blackpearl.locale')
const own = Object.hasOwn(texts, locale ?? '') ? texts[locale] : undefined
if (own) {
  document.documentElement.lang = locale
  document.documentElement.dir = locale === 'ar' || locale === 'fa' ? 'rtl' : 'ltr'
  ;['title', 'text', 'again'].forEach((id, index) => {
    document.getElementById(id).textContent = own[index]
  })
}

window.addEventListener('online', () => window.location.reload())
