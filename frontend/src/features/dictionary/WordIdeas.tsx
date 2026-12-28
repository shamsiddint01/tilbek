import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { searchWords } from '../../services/dictionary'
import { WordPicture } from '../../components/words/WordCloth'
import { byPicture } from '../../components/words/word-pictures'

/** Shown while no word is open: a few words to look at. */
export function WordIdeas({ onSelect }: { onSelect: (wordId: number) => void }) {
  const { t } = useTranslation()
  const ideas = useQuery({
    queryKey: ['word-ideas'],
    queryFn: ({ signal }) => searchWords({ random: true, pageSize: 6 }, signal),
    staleTime: 5 * 60_000,
  })
  return (
    <div className="word-ideas">
      <div>
        <h2>{t('welcome.pickWord')}</h2>
        <p>{t('welcome.pickWordHint')}</p>
      </div>
      {byPicture(ideas.data?.items ?? [], ({ value }) => value).map((words, plain) =>
        words.length > 0 && (
          <ul key={plain}>
            {words.map(({ id, translations, value }) => (
              <li key={id}>
                <button onClick={() => onSelect(id)} type="button">
                  {!plain && (
                    <span className="word-ideas__picture">
                      <WordPicture word={value} />
                    </span>
                  )}
                  <strong lang="en">{value}</strong>
                  <span>{translations[0]?.value}</span>
                </button>
              </li>
            ))}
          </ul>
        ),
      )}
    </div>
  )
}
