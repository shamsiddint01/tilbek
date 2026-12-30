import { MigrationInterface, QueryRunner } from 'typeorm';

/** One row for every finished round of a game, of speaking or of listening. Achievements count them. */
export class FinishedRounds20261230150000 implements MigrationInterface {
  name = 'FinishedRounds20261230150000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE finished_rounds (
        id bigserial PRIMARY KEY,
        user_id int NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        activity varchar(16) NOT NULL
          CONSTRAINT ck_finished_rounds_activity CHECK (activity IN ('game', 'speaking', 'listening')),
        finished_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await queryRunner.query(
      'CREATE INDEX ix_finished_rounds_user_time ON finished_rounds (user_id, finished_at)',
    );
    // The only rounds that were kept before.
    await queryRunner.query(`
      INSERT INTO finished_rounds (user_id, activity, finished_at)
      SELECT user_id, 'game', created_at FROM ninja_game_scores ORDER BY created_at, id
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE finished_rounds');
  }
}
