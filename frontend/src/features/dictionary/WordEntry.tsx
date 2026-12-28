import * as m from 'motion/react-m'
import { useTranslation } from 'react-i18next'
import { PopText } from '../../components/motion/PopText'
import { Tilt } from '../../components/motion/Tilt'
import { SpeakerButton } from '../../components/ui/SpeakerButton'
import type {
  WordDetailsMeaning,
  WordDetailsResponse,
} from '../../services/dictionary'
import { WordPicture } from '../../components/words/WordCloth'
import { hasPicture, photoLicence, photoOf } from '../../components/words/word-pictures'
import { groupRelations } from './word-relations'

interface WordEntryProps {
  word: WordDetailsResponse
  onSelectWord: (wordId: number) => void
}

/** One dictionary entry: the word, its translation, then every meaning. */
export function WordEntry({ onSelectWord, word }: WordEntryProps) {
  const { t } = useTranslation()
  const { sourceLanguage, targetLanguage } = word.dictionary
  const level = word.meanings.find((meaning) => meaning.cefrLevel)?.cefrLevel
  const partOfSpeech =
    word.partOfSpeech.title === 'unknown'
      ? null
      : t(`word.partOfSpeech.${word.partOfSpeech.title}`, {
          defaultValue: word.partOfSpeech.title,
        })
  const isEnglish = sourceLanguage.shortCode === 'en'
  const photo = isEnglish ? photoOf(word.value) : undefined
  const recording = word.pronunciations.find((item) => item.audio)?.audio

  return (
    <article className="entry">
      <div className="entry__body">
        {isEnglish && hasPicture(word.value) && (
          <m.div
            animate={{ rotate: 0, scale: 1 }}
            className="entry__picture"
            initial={{ rotate: 7, scale: 0.6 }}
            key={word.id}
            transition={{ damping: 14, stiffness: 210, type: 'spring' }}
          >
            <Tilt><WordPicture word={word.value} /></Tilt>
          </m.div>
        )}
        <header className="entry__head">
          <div className="entry__title">
            <h2 lang={sourceLanguage.shortCode}><PopText text={word.value} /></h2>
            <SpeakerButton
              audio={recording}
              label={t('common.playPronunciation', { word: word.value })}
              lang={
                sourceLanguage.shortCode === 'en'
                  ? 'en-US'
                  : sourceLanguage.shortCode
              }
              unavailableLabel={t('common.speechUnavailable')}
              word={word.value}
            />
          </div>
          <p className="entry__facts">
            {word.pronunciations.map((item) => (
              <span
                className="entry__ipa"
                key={item.id}
                title={item.category.title}
              >
                {item.value}
              </span>
            ))}
            {partOfSpeech && <span>{partOfSpeech}</span>}
            {level && <span className="entry__level">{level.toUpperCase()}</span>}
          </p>
        </header>

        {photo && (
          <p className="entry__credit">
            <a href={photo.credit.source} rel="noreferrer" target="_blank">
              {t('habit.photoBy', { author: photo.credit.author })}
            </a>
            {', '}
            <a href={photoLicence} rel="noreferrer" target="_blank">CC BY 2.0</a>
          </p>
        )}
        {word.meanings.length === 0 && (
          <p className="entry__empty">{t('word.noMeanings')}</p>
        )}
        <ol
          className={`entry__meanings${word.meanings.length > 1 ? ' entry__meanings--numbered' : ''}`}
        >
          {word.meanings.map((meaning) => (
            <li key={meaning.id}>
              <Meaning
                meaning={meaning}
                onSelectWord={onSelectWord}
                sourceLang={sourceLanguage.shortCode}
                targetLang={targetLanguage}
                word={word.value}
              />
            </li>
          ))}
        </ol>
      </div>
    </article>
  )
}

/** The word, also with a common ending, is underlined with a marker. */
function Marked({ sentence, word }: { sentence: string; word: string }) {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const [found] = sentence.match(new RegExp(`\\b${escaped}(?:s|es|d|ed|ing|r|er|n)?\\b`, 'i')) ?? []
  if (!found) return sentence
  const start = sentence.indexOf(found)
  return (
    <>
      {sentence.slice(0, start)}
      <mark>{found}</mark>
      {sentence.slice(start + found.length)}
    </>
  )
}

interface MeaningProps {
  meaning: WordDetailsMeaning
  onSelectWord: (wordId: number) => void
  sourceLang: string
  targetLang: { shortCode: string; isRtl: boolean }
  word: string
}

function Meaning({
  meaning,
  onSelectWord,
  sourceLang,
  targetLang,
  word,
}: MeaningProps) {
  const { t } = useTranslation()
  const translations = meaning.translations.map((item) => item.value)
  const relations = groupRelations(meaning.relations)

  return (
    <>
      {translations.length > 0 && (
        <p
          className="entry__translation"
          dir={targetLang.isRtl ? 'rtl' : undefined}
          lang={targetLang.shortCode}
        >
          {translations.join(', ')}
        </p>
      )}
      {!translations.includes(meaning.value) && (
        <p className="entry__definition">{meaning.value}</p>
      )}
      {meaning.notes && <p className="entry__note">{meaning.notes}</p>}

      {meaning.examples.length > 0 && (
        <ul
          aria-label={t('word.examples')}
          className="entry__examples"
          lang={sourceLang}
        >
          {meaning.examples.map((item) => (
            <li key={item.id}><Marked sentence={item.value} word={word} /></li>
          ))}
        </ul>
      )}

      <dl className="entry__sections">
        {meaning.collocations.length > 0 && (
          <div>
            <dt>{t('word.collocations')}</dt>
            {meaning.collocations.map((item) => (
              <dd key={item.id}>
                <span lang={sourceLang}>{item.value}</span>
                {item.notes && <small>{item.notes}</small>}
              </dd>
            ))}
          </div>
        )}
        {meaning.phrases.length > 0 && (
          <div>
            <dt>{t('word.phrases')}</dt>
            {meaning.phrases.map((item) => (
              <dd key={item.id}>
                <span lang={sourceLang}>{item.value}</span>
                {item.notes && <small>{item.notes}</small>}
              </dd>
            ))}
          </div>
        )}
        {relations.length > 0 && (
          <div>
            <dt>{t('word.related')}</dt>
            {relations.map(([type, words]) => (
              <dd className="entry__relation" key={type}>
                <small>{t(`word.relation.${type}`, { defaultValue: type })}</small>
                {words.map((item) => (
                  <button
                    key={item.meaningId}
                    lang={sourceLang}
                    onClick={() => onSelectWord(item.wordId)}
                    type="button"
                  >
                    {item.word}
                  </button>
                ))}
              </dd>
            ))}
          </div>
        )}
        {(meaning.domains.length > 0 || meaning.properties.length > 0) && (
          <div>
            <dt>{t('word.grammar')}</dt>
            {meaning.properties.map((item) => (
              <dd key={item.id}>
                {item.value}
                <small>{item.category.title}</small>
              </dd>
            ))}
            {meaning.domains.map((item) => (
              <dd key={item.id}>
                {item.parent
                  ? `${item.parent.title} / ${item.title}`
                  : item.title}
                <small>{t('word.topic')}</small>
              </dd>
            ))}
          </div>
        )}
      </dl>
    </>
  )
}
