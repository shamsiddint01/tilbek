import { MigrationInterface, QueryRunner } from 'typeorm';

/** Remembers which text from the code each word already received. */
export class WordContentUpdates20261229210000 implements MigrationInterface {
  name = 'WordContentUpdates20261229210000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE word_content_updates (
        key varchar(160) PRIMARY KEY,
        content jsonb NOT NULL,
        applied_at timestamptz NOT NULL DEFAULT now()
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE word_content_updates');
  }
}
