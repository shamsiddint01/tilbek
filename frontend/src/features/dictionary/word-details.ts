import { useQuery } from '@tanstack/react-query'
import { getAuthSession } from '../../services/auth-session'
import { getWordDetails } from '../../services/dictionary'

/** Everything the word details endpoint asks for. */
const detailsPermissions = [
  'word:get-by-id',
  'pronunciation:get-all',
  'meaning:get-all',
  'example:get-all',
  'translation:get-all',
  'collocation:get-all',
  'meaning-phrase:get-all',
  'meaning-domain:get-all',
  'meaning-property:get-all',
  'meaning-relation:get-all',
]

export function canReadWordDetails() {
  const permissions = getAuthSession()?.permissions ?? []
  return detailsPermissions.every((permission) => permissions.includes(permission))
}

export function useWordDetails(wordId: number | undefined) {
  return useQuery({
    queryKey: ['word-details', wordId],
    queryFn: ({ signal }) => getWordDetails(wordId!, signal),
    enabled: wordId !== undefined && canReadWordDetails(),
  })
}
