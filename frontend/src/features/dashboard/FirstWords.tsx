import { Check } from 'lucide-react'
import { AnimatePresence } from 'motion/react'
import * as m from 'motion/react-m'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { ErrorState } from '../../components/ui/ErrorState'
import { GlassCard } from '../../components/ui/GlassCard'
import { Loading } from '../../components/ui/Loading'
import { usePageTitle } from '../../hooks/usePageTitle'
import { searchWords } from '../../services/dictionary'
import type { WordSearchItem } from '../../services/dictionary'
import { saveProgress } from '../../services/progress'
import { WordPicture } from '../../components/words/WordCloth'
import { byPicture } from '../../components/words/word-pictures'
import { cn } from '../../lib/cn'
import { useLearnerSettings } from './learner-settings'
import { errorText } from '../../lib/error-text'

const levels = ['a1', 'a2', 'b1', 'b2', 'c1', 'c2']

/** Choose some words, then practise them at once. Also a new learner's home. */
export function FirstWords({ first = false }: { first?: boolean }) {
  const { t } = useTranslation()
  usePageTitle(t(first ? 'dashboard.title' : 'habit.learnTitle'))
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const settings = useLearnerSettings()
  const [picked, setPicked] = useState<string | null>(null)
  const level = picked ?? settings.data?.level ?? 'a1'
  const [chosen, setChosen] = useState<WordSearchItem[]>([])

  const words = useQuery({
    queryKey: ['first-words', level],
    queryFn: ({ signal }) =>
      searchWords({ cefrLevel: level, progress: 'none', random: true, pageSize: 12 }, signal),
    enabled: !settings.isLoading,
    placeholderData: keepPreviousData,
    // A new random set must not replace the words someone is looking at.
    staleTime: Infinity,
    // After a start these words are no longer new.
    gcTime: 0,
  })

  const start = useMutation({
    // Saving a word twice is safe, so a failed start can simply be repeated.
    mutationFn: () =>
      Promise.all(chosen.map(({ id }) => saveProgress({ wordId: id }))),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['reviews'] })
      navigate('/reviews')
      void queryClient.invalidateQueries({ queryKey: ['learning-progress'] })
      void queryClient.invalidateQueries({ queryKey: ['dashboard-overview'] })
    },
  })

  const isChosen = (id: number) => chosen.some((word) => word.id === id)
  const toggle = (word: WordSearchItem) =>
    setChosen((current) =>
      current.some(({ id }) => id === word.id)
        ? current.filter(({ id }) => id !== word.id)
        : [...current, word],
    )
  // Words chosen earlier stay in view after "Other words" or a new level.
  const shown = [
    ...chosen,
    ...(words.data?.items ?? []).filter(({ id }) => !isChosen(id)),
  ].sort((a, b) => a.id - b.id)

  return (
    <GlassCard className="first-words">
      <div className="first-words__head">
        <h1>{t(first ? 'welcome.first.title' : 'habit.learnTitle')}</h1>
        <p>{t('welcome.first.hint')}</p>
        <fieldset>
          <legend>{t('welcome.first.level')}</legend>
          {levels.map((value) => (
            <label key={value}>
              <input
                checked={level === value}
                name="first-level"
                onChange={() => setPicked(value)}
                type="radio"
                value={value}
              />
              <span>{value.toUpperCase()}</span>
            </label>
          ))}
        </fieldset>
        <Link className="first-words__test" to="/level-test">{t('levelTest.link')}</Link>
      </div>

      {words.isPending ? (
        <Loading label={t('common.loading')} />
      ) : words.isError ? (
        <ErrorState
          description={errorText(words.error)}
          onRetry={() => void words.refetch()}
          title={t('common.loadError')}
        />
      ) : shown.length === 0 ? (
        <p>{t('welcome.first.empty')}</p>
      ) : (
        byPicture(shown, ({ value }) => value).map((group, plain) =>
          group.length > 0 && (
            <ul aria-busy={words.isFetching} className="first-words__grid" key={plain}>
              {group.map((word, index) => (
                <m.li
                  animate={{ rotate: 0, scale: 1 }}
                  initial={{ rotate: index % 2 ? 6 : -6, scale: 0.7 }}
                  key={word.id}
                  transition={{ damping: 16, delay: index * 0.03, stiffness: 260, type: 'spring' }}
                >
                  <m.button
                    aria-pressed={isChosen(word.id)}
                    className={cn(isChosen(word.id) && 'is-chosen')}
                    onClick={() => toggle(word)}
                    type="button"
                    whileTap={{ scale: 0.93 }}
                  >
                    <AnimatePresence>
                      {isChosen(word.id) && (
                        <m.i
                          animate={{ rotate: 0, scale: 1 }}
                          aria-hidden="true"
                          exit={{ scale: 0 }}
                          initial={{ rotate: -90, scale: 0 }}
                          transition={{ damping: 13, stiffness: 420, type: 'spring' }}
                        >
                          <Check size={18} strokeWidth={3} />
                        </m.i>
                      )}
                    </AnimatePresence>
                    {!plain && (
                      <span className="first-words__picture">
                        <WordPicture word={word.value} />
                      </span>
                    )}
                    <strong lang="en">{word.value}</strong>
                    <span>{word.translations[0]?.value}</span>
                  </m.button>
                </m.li>
              ))}
            </ul>
          ),
        )
      )}

      <div className="first-words__foot">
        <Button
          disabled={chosen.length === 0}
          loading={start.isPending}
          onClick={() => start.mutate()}
          type="button"
        >
          {chosen.length > 0
            ? t('welcome.first.start', { count: chosen.length })
            : t('welcome.first.none')}
        </Button>
        <Button
          loading={words.isFetching && !words.isPending}
          onClick={() => void words.refetch()}
          type="button"
          variant="secondary"
        >
          {t('welcome.first.others')}
        </Button>
        {start.isError && <p role="alert">{errorText(start.error)}</p>}
      </div>
    </GlassCard>
  )
}
