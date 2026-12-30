import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { PopText } from '../../components/motion/PopText'
import { Tilt } from '../../components/motion/Tilt'
import { Button } from '../../components/ui/Button'
import { GlassCard } from '../../components/ui/GlassCard'
import { SpeakerButton } from '../../components/ui/SpeakerButton'
import { searchWords } from '../../services/dictionary'
import { saveProgress } from '../../services/progress'
import { WordPicture } from '../../components/words/WordCloth'
import { hasPicture } from '../../components/words/word-pictures'
import { cn } from '../../lib/cn'
import { errorText } from '../../lib/error-text'

interface WordOfDayProps {
  /** Words the learner already has; they need no "add" button. */
  tracked: Set<number>
  canAdd: boolean
}

/** The A1 list in steps of a prime, so neighbouring days differ. */
const step = 61

function localDay() {
  const now = new Date()
  return Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000)
}

/** One word a day, the same for every learner. */
export function WordOfDay({ canAdd, tracked }: WordOfDayProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const day = localDay()
  const { data: word } = useQuery({
    queryKey: ['word-of-day', day],
    queryFn: async ({ signal }) => {
      const level = { cefrLevel: 'a1', pageSize: 1 }
      const first = await searchWords(level, signal)
      if (first.total === 0) return null
      const { items } = await searchWords({ ...level, page: ((day * step) % first.total) + 1 }, signal)
      return items[0] ?? null
    },
    staleTime: Infinity,
  })
  const add = useMutation({
    mutationFn: (wordId: number) => saveProgress({ wordId }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['reviews'] })
      void queryClient.invalidateQueries({ queryKey: ['learning-progress'] })
      void queryClient.invalidateQueries({ queryKey: ['dashboard-overview'] })
    },
  })
  if (!word) return null

  const translation = word.translations[0]?.value
  return (
    <GlassCard className={cn('word-of-day', !hasPicture(word.value) && 'word-of-day--plain')}>
      {hasPicture(word.value) && (
        <div className="word-of-day__picture">
          <Tilt><WordPicture word={word.value} /></Tilt>
        </div>
      )}
      <div className="word-of-day__text">
        <h2>{t('habit.wordOfDay')}</h2>
        <div className="word-of-day__word">
          <strong lang="en"><PopText delay={0.3} text={word.value} /></strong>
          <SpeakerButton
            label={`${t('welcome.listen')}: ${word.value}`}
            unavailableLabel={t('welcome.noAudio')}
            word={word.value}
          />
          <span>{word.pronunciation}</span>
        </div>
        <p>
          <b lang="uz">{translation}</b>
          {word.definition && word.definition !== translation && <span lang="en">{word.definition}</span>}
        </p>
        <div className="word-of-day__actions">
          {add.isSuccess ? (
            <span role="status">{t('habit.added')}</span>
          ) : canAdd && !tracked.has(word.id) ? (
            <Button loading={add.isPending} onClick={() => add.mutate(word.id)} type="button">
              {t('habit.addWord')}
            </Button>
          ) : null}
          <Link
            className="button button--secondary"
            to={`/dictionary?search=${encodeURIComponent(word.value)}&word=${word.id}`}
          >
            {t('habit.openWord')}
          </Link>
          {add.isError && <span role="alert">{errorText(add.error)}</span>}
        </div>
      </div>
    </GlassCard>
  )
}
