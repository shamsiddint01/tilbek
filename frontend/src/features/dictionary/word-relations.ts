import type { WordRelation } from '../../services/dictionary'

/**
 * How a relation reads from the other word's side. Relations missing here
 * (troponym, causeOf, entails) have no name for the reverse direction, so they
 * are shown only on the word they were saved on.
 */
const reverseRelation: Partial<Record<string, string>> = {
  synonym: 'synonym',
  antonym: 'antonym',
  seeAlso: 'seeAlso',
  hypernym: 'hyponym',
  hyponym: 'hypernym',
  partMeronym: 'partHolonym',
  partHolonym: 'partMeronym',
  memberMeronym: 'memberHolonym',
  memberHolonym: 'memberMeronym',
  substanceMeronym: 'substanceHolonym',
  substanceHolonym: 'substanceMeronym',
}

/** Related words by relation type, as seen from the open word, without repeats. */
export function groupRelations(
  relations: WordRelation[],
): [type: string, words: WordRelation[]][] {
  const groups = new Map<string, Map<number, WordRelation>>()
  for (const relation of relations) {
    const type =
      relation.direction === 'outgoing'
        ? relation.relationType
        : reverseRelation[relation.relationType]
    if (!type) continue
    const words = groups.get(type) ?? new Map<number, WordRelation>()
    groups.set(type, words.set(relation.meaningId, relation))
  }
  return [...groups].map(([type, words]) => [type, [...words.values()]])
}
