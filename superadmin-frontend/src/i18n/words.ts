/** Names from the dictionary that the audit log shows. */
const en = {
  pos: {
    noun: 'noun', verb: 'verb', adjective: 'adjective', adverb: 'adverb', pronoun: 'pronoun', preposition: 'preposition',
    conjunction: 'conjunction', interjection: 'interjection', unknown: 'not set',
  },
  relation: {
    synonym: 'Same meaning', antonym: 'Opposite', hypernym: 'More general', hyponym: 'More specific', seeAlso: 'See also',
    partHolonym: 'Part of', partMeronym: 'Has part', memberHolonym: 'Member of', memberMeronym: 'Has member',
    substanceHolonym: 'Material of', substanceMeronym: 'Made of', troponym: 'A way to', causeOf: 'Causes', entails: 'Involves',
  },
}

const uz: typeof en = {
  pos: {
    noun: 'ot', verb: 'fe’l', adjective: 'sifat', adverb: 'ravish', pronoun: 'olmosh', preposition: 'predlog',
    conjunction: 'bog‘lovchi', interjection: 'undov', unknown: 'belgilanmagan',
  },
  relation: {
    synonym: 'Ma’nodosh', antonym: 'Qarama-qarshi', hypernym: 'Umumiyroq', hyponym: 'Aniqroq', seeAlso: 'Yana qarang',
    partHolonym: 'Qismi', partMeronym: 'Qismlari', memberHolonym: 'A’zosi', memberMeronym: 'A’zolari',
    substanceHolonym: 'Materiali', substanceMeronym: 'Nimadan qilingan', troponym: 'Bajarish usuli', causeOf: 'Sabab bo‘ladi', entails: 'O‘z ichiga oladi',
  },
}

const ru: typeof en = {
  pos: {
    noun: 'существительное', verb: 'глагол', adjective: 'прилагательное', adverb: 'наречие', pronoun: 'местоимение',
    preposition: 'предлог', conjunction: 'союз', interjection: 'междометие', unknown: 'не указана',
  },
  relation: {
    synonym: 'Синоним', antonym: 'Антоним', hypernym: 'Более общее', hyponym: 'Более узкое', seeAlso: 'См. также',
    partHolonym: 'Часть чего', partMeronym: 'Состоит из частей', memberHolonym: 'Входит в группу', memberMeronym: 'Участники',
    substanceHolonym: 'Материал для', substanceMeronym: 'Сделано из', troponym: 'Способ', causeOf: 'Вызывает', entails: 'Предполагает',
  },
}

export const words = { en, uz, ru }
