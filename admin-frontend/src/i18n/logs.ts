const en = {
  history: 'Change history', filteredByWord: 'Showing changes to “{{name}}”.', empty: 'empty', yes: 'yes', no: 'no',
  operation: { create: '{{item}} added', update: '{{item}} changed', delete: '{{item}} deleted' },
  resource: {
    word: 'Word', meaning: 'Meaning', translation: 'Translation', pronunciation: 'Pronunciation', example: 'Example',
    collocation: 'Word pair', 'meaning-phrase': 'Phrase', 'meaning-domain': 'Word topic', 'meaning-property': 'Word grammar',
    'meaning-relation': 'Related word', dictionary: 'Dictionary', language: 'Language', 'part-of-speech': 'Part of speech',
    'relation-rule': 'Relation rule', 'pronunciation-category': 'Pronunciation type', 'property-category': 'Grammar category',
    property: 'Grammar property', domain: 'Topic', 'pos-property-category': 'Grammar for part of speech',
  },
  field: {
    word: 'Word', partOfSpeech: 'Part of speech', dictionary: 'Dictionary', translations: 'Translations', meanings: 'Meanings',
    definition: 'Definition', shortMeaning: 'Short meaning', level: 'Level', notes: 'Note', position: 'Order',
    translation: 'Translation', meaning: 'Meaning', pronunciation: 'Pronunciation', category: 'Category', audio: 'Audio',
    example: 'Example', usage: 'Where it is used', collocation: 'Word pair', phrase: 'Phrase', domain: 'Topic', property: 'Property',
    relatedWord: 'Related word', relationType: 'Relation', title: 'Title', description: 'Description', language: 'Language',
    sourceLanguage: 'From language', targetLanguage: 'To language', isActive: 'Active', nativeTitle: 'Native title',
    shortCode: 'Code', isRtl: 'Written right to left', shortTitle: 'Short title', parent: 'Parent topic',
    isMutuallyExclusive: 'Only one at a time', sourcePartOfSpeech: 'From part of speech', targetPartOfSpeech: 'To part of speech',
  },
}

const uz: typeof en = {
  history: 'O‘zgarishlar tarixi', filteredByWord: '“{{name}}” so‘zidagi o‘zgarishlar ko‘rsatilmoqda.', empty: 'bo‘sh', yes: 'ha', no: 'yo‘q',
  operation: { create: '{{item}} qo‘shildi', update: '{{item}} o‘zgardi', delete: '{{item}} o‘chirildi' },
  resource: {
    word: 'So‘z', meaning: 'Ma’no', translation: 'Tarjima', pronunciation: 'Talaffuz', example: 'Misol',
    collocation: 'Birikma', 'meaning-phrase': 'Ibora', 'meaning-domain': 'So‘z mavzusi', 'meaning-property': 'So‘z grammatikasi',
    'meaning-relation': 'Bog‘liq so‘z', dictionary: 'Lug‘at', language: 'Til', 'part-of-speech': 'So‘z turkumi',
    'relation-rule': 'Bog‘lanish qoidasi', 'pronunciation-category': 'Talaffuz turi', 'property-category': 'Grammatik kategoriya',
    property: 'Grammatik xususiyat', domain: 'Mavzu', 'pos-property-category': 'Turkum grammatikasi',
  },
  field: {
    word: 'So‘z', partOfSpeech: 'So‘z turkumi', dictionary: 'Lug‘at', translations: 'Tarjimalar', meanings: 'Ma’nolar',
    definition: 'Ta’rif', shortMeaning: 'Qisqa ma’no', level: 'Daraja', notes: 'Izoh', position: 'Tartib',
    translation: 'Tarjima', meaning: 'Ma’no', pronunciation: 'Talaffuz', category: 'Kategoriya', audio: 'Audio',
    example: 'Misol', usage: 'Qayerda ishlatiladi', collocation: 'Birikma', phrase: 'Ibora', domain: 'Mavzu', property: 'Xususiyat',
    relatedWord: 'Bog‘liq so‘z', relationType: 'Bog‘lanish', title: 'Nomi', description: 'Tavsif', language: 'Til',
    sourceLanguage: 'Qaysi tildan', targetLanguage: 'Qaysi tilga', isActive: 'Faol', nativeTitle: 'Asl nomi',
    shortCode: 'Kod', isRtl: 'O‘ngdan chapga yoziladi', shortTitle: 'Qisqa nomi', parent: 'Yuqori mavzu',
    isMutuallyExclusive: 'Faqat bittasi', sourcePartOfSpeech: 'Qaysi turkumdan', targetPartOfSpeech: 'Qaysi turkumga',
  },
}

const ru: typeof en = {
  history: 'История изменений', filteredByWord: 'Показаны изменения слова «{{name}}».', empty: 'пусто', yes: 'да', no: 'нет',
  operation: { create: '{{item}}: добавление', update: '{{item}}: изменение', delete: '{{item}}: удаление' },
  resource: {
    word: 'Слово', meaning: 'Значение', translation: 'Перевод', pronunciation: 'Произношение', example: 'Пример',
    collocation: 'Сочетание', 'meaning-phrase': 'Фраза', 'meaning-domain': 'Тема слова', 'meaning-property': 'Грамматика слова',
    'meaning-relation': 'Связанное слово', dictionary: 'Словарь', language: 'Язык', 'part-of-speech': 'Часть речи',
    'relation-rule': 'Правило связи', 'pronunciation-category': 'Тип произношения', 'property-category': 'Грамматическая категория',
    property: 'Грамматическое свойство', domain: 'Тема', 'pos-property-category': 'Грамматика части речи',
  },
  field: {
    word: 'Слово', partOfSpeech: 'Часть речи', dictionary: 'Словарь', translations: 'Переводы', meanings: 'Значения',
    definition: 'Определение', shortMeaning: 'Краткое значение', level: 'Уровень', notes: 'Примечание', position: 'Порядок',
    translation: 'Перевод', meaning: 'Значение', pronunciation: 'Произношение', category: 'Категория', audio: 'Аудио',
    example: 'Пример', usage: 'Где используется', collocation: 'Сочетание', phrase: 'Фраза', domain: 'Тема', property: 'Свойство',
    relatedWord: 'Связанное слово', relationType: 'Связь', title: 'Название', description: 'Описание', language: 'Язык',
    sourceLanguage: 'С языка', targetLanguage: 'На язык', isActive: 'Активен', nativeTitle: 'Название на языке',
    shortCode: 'Код', isRtl: 'Пишется справа налево', shortTitle: 'Краткое название', parent: 'Родительская тема',
    isMutuallyExclusive: 'Только одно', sourcePartOfSpeech: 'От части речи', targetPartOfSpeech: 'К части речи',
  },
}

/** Strings for dictionary changes in the audit log. */
export const logs = { en, uz, ru }
