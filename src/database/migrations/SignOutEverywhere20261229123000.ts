import { MigrationInterface, QueryRunner } from 'typeorm';

/** Sign-ins made before this moment no longer count. Empty: all of them do. */
export class SignOutEverywhere20261229123000 implements MigrationInterface {
  name = 'SignOutEverywhere20261229123000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE users ADD COLUMN signed_out_at timestamptz');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE users DROP COLUMN signed_out_at');
  }
}
