import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Search text now stores every kind of apostrophe as ', so qo‘l, qoʻl and qo'l
 * all find the same word. Only the hidden search columns change.
 */
export class FoldApostrophes20261225180000 implements MigrationInterface {
  name = 'FoldApostrophes20261225180000';

  async up(queryRunner: QueryRunner): Promise<void> {
    for (const table of [
      'words',
      'meanings',
      'translations',
      'collocations',
      'meaning_phrases',
    ]) {
      await queryRunner.query(
        `UPDATE ${table}
         SET normalized_value = translate(normalized_value, $1, $2)
         WHERE normalized_value <> translate(normalized_value, $1, $2)`,
        ['\u2018\u2019\u02BB\u02BC\u0060\u00B4', "'".repeat(6)],
      );
    }
  }

  async down(): Promise<void> {
    // The visible text was never changed, so there is nothing to put back.
  }
}
