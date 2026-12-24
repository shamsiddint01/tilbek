import { MigrationInterface, QueryRunner } from 'typeorm';

export class NinjaGameLeaderboard20261221100000
  implements MigrationInterface
{
  name = 'NinjaGameLeaderboard20261221100000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE ninja_game_scores (
        id SERIAL PRIMARY KEY,
        user_id int NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        completed_jumps int NOT NULL CHECK (completed_jumps >= 1),
        score int NOT NULL CHECK (score >= 0),
        created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await queryRunner.query(`
      CREATE INDEX ix_ninja_game_scores_leaderboard
      ON ninja_game_scores (completed_jumps DESC, score DESC, created_at ASC)
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE ninja_game_scores');
  }
}
