import { useQuery } from '@tanstack/react-query'
import { WordPicture } from '../../components/words/WordCloth'
import { byPicture, hasPicture } from '../../components/words/word-pictures'
import { listWordListItems } from '../../services/vocabulary'

/** Three words of a list, held like cards in a hand. */
export function ListCover({ listId }: { listId: number }) {
  const { data = [] } = useQuery({
    queryKey: ['word-list-items', listId],
    queryFn: ({ signal }) => listWordListItems(listId, signal),
  })
  const words = byPicture(data, ({ word }) => word).flat().slice(0, 3)

  return (
    <div aria-hidden="true" className="list-cover">
      {words.map(({ word, wordId }) => (
        <span key={wordId}>
          {hasPicture(word) && <WordPicture word={word} />}
          <b>{word}</b>
        </span>
      ))}
    </div>
  )
}
