/** Finds one part of a word; `word` is the word in the outer query. */
export const wordPartQueries = {
  translation: 'SELECT 1 FROM translations t WHERE t.word_id = word.id',
  // Many meanings only repeat a translation. That does not explain the word.
  definition: `SELECT 1 FROM meanings m WHERE m.word_id = word.id AND TRIM(m.value) <> ''
    AND NOT EXISTS (SELECT 1 FROM translations t
      WHERE t.word_id = word.id AND LOWER(TRIM(t.value)) = LOWER(TRIM(m.value)))`,
  example:
    'SELECT 1 FROM examples e JOIN meanings m ON m.id = e.meaning_id WHERE m.word_id = word.id',
  pronunciation: 'SELECT 1 FROM pronunciations p WHERE p.word_id = word.id',
};
