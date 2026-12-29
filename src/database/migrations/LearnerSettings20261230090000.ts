import { MigrationInterface, QueryRunner } from 'typeorm';

/** What a learner chose for themselves: answers a day, and the level from the level test. */
export class LearnerSettings20261230090000 implements MigrationInterface {
  name = 'LearnerSettings20261230090000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE learner_settings (
        user_id int PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        daily_goal smallint
          CONSTRAINT ck_learner_settings_daily_goal CHECK (daily_goal BETWEEN 1 AND 100),
        level "cefrLevel"
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE learner_settings');
  }
}
