import { MigrationInterface, QueryRunner } from 'typeorm';

const indexes = [
  ['ix_meaning_phrases_meaning', 'meaning_phrases (meaning_id)'],
  // varchar_pattern_ops lets PostgreSQL use the index for `LIKE 'term%'`.
  [
    'ix_words_dictionary_normalized_value',
    'words (dictionary_id, normalized_value varchar_pattern_ops)',
  ],
  [
    'ix_words_normalized_value',
    'words (normalized_value varchar_pattern_ops)',
  ],
  [
    'ix_translations_normalized_value',
    'translations (normalized_value varchar_pattern_ops)',
  ],
  ['ix_translations_word', 'translations (word_id)'],
  ['ix_translations_meaning', 'translations (meaning_id)'],
  ['ix_pronunciations_word', 'pronunciations (word_id)'],
  ['ix_meanings_word', 'meanings (word_id)'],
  ['ix_examples_meaning', 'examples (meaning_id)'],
  ['ix_collocations_meaning', 'collocations (meaning_id)'],
  ['ix_meaning_relations_target', 'meaning_relations (target_meaning_id)'],
] as const;

/**
 * Additive migration:
 * - meaning_phrases, the last table of the BlackPearl diagram
 * - indexes for word search and the word details endpoint
 * - `meaning-phrase` permissions, given to every role that already holds the
 *   matching `collocation` permission. A new database has no permissions yet;
 *   there the seed scripts create them.
 */
export class MeaningPhrasesAndWordSearch20261225110000
  implements MigrationInterface
{
  name = 'MeaningPhrasesAndWordSearch20261225110000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE meaning_phrases (
        id SERIAL PRIMARY KEY,
        meaning_id int NOT NULL REFERENCES meanings(id),
        value varchar(256) NOT NULL,
        normalized_value varchar(256) NOT NULL,
        notes text,
        position int NOT NULL DEFAULT 1
      )
    `);
    for (const [name, target] of indexes) {
      await queryRunner.query(`CREATE INDEX ${name} ON ${target}`);
    }

    await queryRunner.query(`
      INSERT INTO permissions (resource, action)
      SELECT DISTINCT 'meaning-phrase', source.action
      FROM permissions source
      WHERE source.resource = 'collocation'
        AND NOT EXISTS (
          SELECT 1 FROM permissions existing
          WHERE existing.resource = 'meaning-phrase'
            AND existing.action = source.action
        )
    `);
    await queryRunner.query(`
      INSERT INTO role_permissions (role_id, permission_id)
      SELECT DISTINCT granted.role_id, phrase.id
      FROM role_permissions granted
      JOIN permissions source
        ON source.id = granted.permission_id AND source.resource = 'collocation'
      JOIN permissions phrase
        ON phrase.resource = 'meaning-phrase' AND phrase.action = source.action
      ON CONFLICT DO NOTHING
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DELETE FROM role_permissions WHERE permission_id IN (
        SELECT id FROM permissions WHERE resource = 'meaning-phrase'
      )
    `);
    await queryRunner.query(
      `DELETE FROM permissions WHERE resource = 'meaning-phrase'`,
    );
    for (const [name] of [...indexes].reverse()) {
      await queryRunner.query(`DROP INDEX ${name}`);
    }
    await queryRunner.query('DROP TABLE meaning_phrases');
  }
}
