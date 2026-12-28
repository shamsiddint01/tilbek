import type { EntityManager } from 'typeorm';
import { normalizeValue } from '../core/database/normalize-value';
import { Dictionary } from '../features/dictionary/entities/dictionary.entity';
import { Example } from '../features/dictionary/entities/example.entity';
import { Meaning } from '../features/dictionary/entities/meaning.entity';
import { Translation } from '../features/dictionary/entities/translation.entity';
import { Word } from '../features/dictionary/entities/word.entity';
import { PartOfSpeech } from '../features/language/entities/part-of-speech.entity';
import { additionalVocabulary } from './demo-vocabulary-data';
import { wordContent } from './word-content-data';

export interface WordContentResult {
  /** Words where at least one thing changed. */
  updated: number;
  unchanged: number;
  /** What was left alone, and why. */
  skipped: string[];
}

/**
 * Replaces the machine-made text of each reviewed word. Anything a person has
 * edited since is kept and reported. Safe to run again.
 */
export async function applyWordContent(
  manager: EntityManager,
  entries = wordContent,
): Promise<WordContentResult> {
  const words = manager.getRepository(Word);
  const meanings = manager.getRepository(Meaning);
  const translations = manager.getRepository(Translation);
  const examples = manager.getRepository(Example);
  const partsOfSpeech = manager.getRepository(PartOfSpeech);
  const machineTranslation = new Map(
    additionalVocabulary.map((item) => [
      `${item.level}:${normalizeValue(item.word)}`,
      normalizeValue(item.translation),
    ]),
  );
  const result: WordContentResult = { updated: 0, unchanged: 0, skipped: [] };

  for (const entry of entries) {
    const dictionary = await manager.getRepository(Dictionary).findOneBy({
      title: `English — Uzbek ${entry.level.toUpperCase()}`,
    });
    const word =
      dictionary &&
      (await words.findOneBy({
        dictionaryId: dictionary.id,
        normalizedValue: normalizeValue(entry.word),
      }));
    const meaning =
      word && (await meanings.findOneBy({ wordId: word.id, position: 1 }));
    if (!dictionary || !word || !meaning) {
      result.skipped.push(`${entry.word}: not in the dictionary`);
      continue;
    }

    let changed = false;
    const original = machineTranslation.get(
      `${entry.level}:${normalizeValue(entry.word)}`,
    );

    const current = await partsOfSpeech.findOneByOrFail({
      id: word.partOfSpeechId,
    });
    const renamed = word.value !== entry.word;
    if (current.title === 'unknown' || renamed) {
      if (current.title === 'unknown') {
        const key = {
          languageId: dictionary.sourceLanguageId,
          title: entry.partOfSpeech,
        };
        const partOfSpeech =
          (await partsOfSpeech.findOneBy(key)) ??
          (await partsOfSpeech.save(
            partsOfSpeech.create({
              ...key,
              shortTitle: entry.partOfSpeech.slice(0, 4),
              description: null,
              position: 1,
            }),
          ));
        word.partOfSpeechId = partOfSpeech.id;
      }
      word.value = entry.word;
      await words.save(word);
      changed = true;
    } else if (current.title !== entry.partOfSpeech) {
      result.skipped.push(`${entry.word}: part of speech was edited`);
    }

    const rows = await translations.find({
      where: { meaningId: meaning.id },
      order: { position: 'ASC', id: 'ASC' },
    });
    const wanted = entry.translations.map(normalizeValue);
    const isMachineMade = rows.every((row) => {
      const value = normalizeValue(row.value);
      return value === original || wanted.includes(value);
    });
    const isCurrent =
      rows.length === wanted.length &&
      rows.every((row, index) => row.value === entry.translations[index]);
    if (!isMachineMade) {
      result.skipped.push(`${entry.word}: translation was edited`);
    } else if (!isCurrent) {
      for (const [index, value] of entry.translations.entries()) {
        const row =
          rows[index] ??
          translations.create({
            dictionaryId: dictionary.id,
            wordId: word.id,
            meaningId: meaning.id,
            notes: null,
          });
        Object.assign(row, {
          value,
          normalizedValue: wanted[index],
          position: index + 1,
        });
        await translations.save(row);
      }
      const extra = rows.slice(wanted.length);
      if (extra.length > 0) await translations.remove(extra);
      changed = true;
    }

    if (normalizeValue(meaning.value) === original) {
      Object.assign(meaning, {
        value: entry.definition,
        normalizedValue: normalizeValue(entry.definition),
        shortValue: null,
      });
      await meanings.save(meaning);
      changed = true;
    } else if (meaning.value !== entry.definition) {
      result.skipped.push(`${entry.word}: definition was edited`);
    }

    if (!(await examples.existsBy({ meaningId: meaning.id }))) {
      await examples.save(
        examples.create({
          meaningId: meaning.id,
          value: entry.example,
          usage: 'Everyday English',
        }),
      );
      changed = true;
    }

    result[changed ? 'updated' : 'unchanged'] += 1;
  }

  return result;
}
