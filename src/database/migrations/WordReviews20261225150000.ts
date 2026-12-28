import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Additive migration for daily reviews:
 * - the review schedule on user_word_progress; an existing word that is not
 *   mastered has no date yet, which means it can be reviewed right away
 * - word_reviews, one row for every answer
 */
export class WordReviews20261225150000 implements MigrationInterface {
  name = 'WordReviews20261225150000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE user_word_progress
        ADD COLUMN review_step smallint NOT NULL DEFAULT 0
          CONSTRAINT ck_user_word_progress_review_step
          CHECK (review_step BETWEEN 0 AND 6),
        ADD COLUMN last_reviewed_at timestamptz,
        ADD COLUMN next_review_at timestamptz
    `);
    await queryRunner.query(`
      CREATE INDEX ix_user_word_progress_next_review
      ON user_word_progress (user_id, next_review_at)
    `);
    await queryRunner.query(`
      CREATE TABLE word_reviews (
        id BIGSERIAL PRIMARY KEY,
        user_id int NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        word_id int NOT NULL REFERENCES words(id) ON DELETE CASCADE,
        is_correct boolean NOT NULL,
        review_step smallint NOT NULL,
        reviewed_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await queryRunner.query(`
      CREATE INDEX ix_word_reviews_user_time ON word_reviews (user_id, reviewed_at)
    `);
    await queryRunner.query(`
      CREATE INDEX ix_word_reviews_word ON word_reviews (word_id)
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE word_reviews');
    await queryRunner.query('DROP INDEX ix_user_word_progress_next_review');
    await queryRunner.query(`
      ALTER TABLE user_word_progress
        DROP COLUMN next_review_at,
        DROP COLUMN last_reviewed_at,
        DROP COLUMN review_step
    `);
  }
}
