import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useToast } from '../../components/ui/toast-context'
import { CEFR_LEVELS, wordsApi } from '../../services/words'
import type { FieldSpec, Values } from './InlineForm'

export const RELATION_TYPES = [
  'synonym', 'antonym', 'hypernym', 'hyponym', 'seeAlso', 'partHolonym', 'partMeronym', 'memberHolonym',
  'memberMeronym', 'substanceHolonym', 'substanceMeronym', 'troponym', 'causeOf', 'entails',
] as const

/** How a relation saved on the other word reads from this word's side. */
const reversed: Partial<Record<string, string>> = {
  hypernym: 'hyponym',
  hyponym: 'hypernym',
  partMeronym: 'partHolonym',
  partHolonym: 'partMeronym',
  memberMeronym: 'memberHolonym',
  memberHolonym: 'memberMeronym',
  substanceMeronym: 'substanceHolonym',
  substanceHolonym: 'substanceMeronym',
}
export const reverseRelation = (type: string) => reversed[type] ?? type

export function useWordLabels() {
  const { t } = useTranslation()
  return {
    partOfSpeech: (title: string) => t(`words.pos.${title}`, { defaultValue: title }),
    relation: (type: string) => t(`words.relation.${type}`, { defaultValue: type }),
  }
}

/** Dictionaries and parts of speech, for filters and forms. */
export function useWordOptions() {
  const dictionaries = useQuery({
    queryKey: ['words-ref', 'dictionaries'],
    queryFn: ({ signal }) => wordsApi.dictionaries(signal),
  })
  const partsOfSpeech = useQuery({
    queryKey: ['words-ref', 'parts-of-speech'],
    queryFn: ({ signal }) => wordsApi.partsOfSpeech(signal),
  })
  return { dictionaries: dictionaries.data ?? [], partsOfSpeech: partsOfSpeech.data ?? [] }
}

/** Runs one change, then refreshes every word on screen. */
export function useWordChange() {
  const { t } = useTranslation()
  const toast = useToast()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (change: () => Promise<unknown>) => change(),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['words'] })
      toast.success(t('words.saved'))
    },
  })
}

export function useMeaningFields(): FieldSpec[] {
  const { t } = useTranslation()
  return [
    { key: 'value', label: t('words.definition'), required: true },
    {
      key: 'cefrLevel',
      label: t('words.level'),
      options: [
        { value: '', label: t('words.noLevel') },
        ...CEFR_LEVELS.map((level) => ({ value: level, label: level.toUpperCase() })),
      ],
    },
    { key: 'shortValue', label: t('words.shortMeaning'), maxLength: 128 },
    { key: 'notes', label: t('words.notes') },
  ]
}

export const toMeaningBody = (values: Values) => ({
  value: values.value,
  cefrLevel: values.cefrLevel || null,
  shortValue: values.shortValue || null,
  notes: values.notes || null,
})
