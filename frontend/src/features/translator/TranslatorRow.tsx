import { ChevronDown } from 'lucide-react'
import { AnimatePresence } from 'motion/react'
import * as m from 'motion/react-m'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ErrorState } from '../../components/ui/ErrorState'
import { SpeakerButton } from '../../components/ui/SpeakerButton'
import { WordPicture } from '../../components/words/WordCloth'
import { hasPicture } from '../../components/words/word-pictures'
import { getAuthSession } from '../../services/auth-session'
import type { WordDetailsResponse, WordSearchItem } from '../../services/dictionary'
import { WordActions } from '../dictionary/WordActions'
import { WordEntry } from '../dictionary/WordEntry'
import { canReadWordDetails, useWordDetails } from '../dictionary/word-details'
import { errorText } from '../../lib/error-text'

/** Only a translation is saved: no explanation, example or anything else. */
const isBare = ({ meanings }: WordDetailsResponse) =>
  meanings.every(
    ({ collocations, examples, notes, phrases, relations, translations, value }) =>
      !notes &&
      collocations.length + examples.length + phrases.length + relations.length === 0 &&
      translations.some((translation) => translation.value === value),
  )

/** A word and its translation. Pressing it opens everything the dictionary knows. */
export function TranslatorRow({ word }: { word: WordSearchItem }) {
  const { t } = useTranslation()
  const panelId = useId()
  // The open word: this one, or a related word chosen inside.
  const [openId, setOpenId] = useState<number>()
  const details = useWordDetails(openId)
  const canOpen = canReadWordDetails()
  const isOpen = openId !== undefined
  const isReady = isOpen && !details.isPending

  return (
    <article className={`translator-result${isOpen ? ' is-open' : ''}`}>
      <div className="translator-result__row">
        <div className="translator-result__heading">
          <h2 lang="en">
            {canOpen ? (
              <button
                aria-busy={(isOpen && details.isPending) || undefined}
                aria-controls={isReady ? panelId : undefined}
                aria-expanded={isOpen}
                onClick={() => setOpenId(isOpen ? undefined : word.id)}
                type="button"
              >
                {word.value}
              </button>
            ) : (
              word.value
            )}
          </h2>
          <SpeakerButton
            label={t('common.playPronunciation', { word: word.value })}
            unavailableLabel={t('common.speechUnavailable')}
            word={word.value}
          />
        </div>
        <div className="translator-result__metadata">
          {word.cefrLevel && (
            <span className="level-badge">{word.cefrLevel.toUpperCase()}</span>
          )}
          <span className="translator-result__pronunciation">
            {word.pronunciation ?? t('translator.pronunciationUnavailable')}
          </span>
        </div>
        <div className="translator-result__translations">
          {word.translations.length ? (
            word.translations.map((translation) => (
              <span key={translation.id}>{translation.value}</span>
            ))
          ) : (
            <span>{t('translator.noTranslation')}</span>
          )}
        </div>
        <span aria-hidden="true" className="translator-result__picture">
          <WordPicture word={word.value} />
        </span>
        {canOpen && (
          <ChevronDown aria-hidden="true" className="translator-result__arrow" size={20} />
        )}
      </div>
      <AnimatePresence initial={false}>
        {isReady && (
          <m.div
            animate={{ height: 'auto', opacity: 1 }}
            className="translator-result__more"
            exit={{ height: 0, opacity: 0 }}
            id={panelId}
            initial={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.32, ease: [0.2, 0.8, 0.2, 1] }}
          >
            {details.isError ? (
              <ErrorState
                description={errorText(details.error)}
                onRetry={() => void details.refetch()}
                title={t('common.loadError')}
              />
            ) : details.data && (
              // The row above already shows its own word and translation.
              <div
                className={[
                  details.data.id === word.id && 'is-same-word',
                  details.data.meanings.length === 1 && 'has-one-meaning',
                ].filter(Boolean).join(' ')}
              >
                {details.data.id === word.id && isBare(details.data) && !hasPicture(word.value) ? (
                  <p className="translator-result__bare">{t('translator.noDetails')}</p>
                ) : (
                  <WordEntry
                    key={`entry-${details.data.id}`}
                    onSelectWord={setOpenId}
                    word={details.data}
                  />
                )}
                <WordActions
                  key={details.data.id}
                  permissions={getAuthSession()?.permissions ?? []}
                  wordId={details.data.id}
                />
              </div>
            )}
          </m.div>
        )}
      </AnimatePresence>
    </article>
  )
}
