import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Additive migration for the Super Admin panel:
 * - account status, registration and login timestamps on users
 * - audit_logs for security-relevant and administrative actions
 * - system_settings for persisted platform configuration
 *
 * Existing rows are kept: current users become `active` and their
 * `created_at` is set to the time this migration runs, because the
 * previous schema did not record registration dates.
 */
export class SuperAdminPanel20261222120000 implements MigrationInterface {
  name = 'SuperAdminPanel20261222120000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "userStatus" AS ENUM ('active', 'inactive', 'suspended')`,
    );
    await queryRunner.query(`
      ALTER TABLE users
        ADD COLUMN status "userStatus" NOT NULL DEFAULT 'active',
        ADD COLUMN status_reason varchar(256),
        ADD COLUMN status_changed_at timestamptz,
        ADD COLUMN last_login_at timestamptz,
        ADD COLUMN created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
        ADD COLUMN updated_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
    `);
    await queryRunner.query(
      `CREATE INDEX ix_users_status ON users (status)`,
    );
    await queryRunner.query(
      `CREATE INDEX ix_users_created_at ON users (created_at DESC)`,
    );

    await queryRunner.query(`
      CREATE TABLE audit_logs (
        id BIGSERIAL PRIMARY KEY,
        actor_id int REFERENCES users(id) ON DELETE SET NULL,
        actor_username varchar(64),
        action varchar(64) NOT NULL,
        target_type varchar(32),
        target_id varchar(64),
        target_label varchar(128),
        success boolean NOT NULL DEFAULT true,
        ip_address varchar(64),
        user_agent varchar(256),
        metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
        created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await queryRunner.query(
      `CREATE INDEX ix_audit_logs_created_at ON audit_logs (created_at DESC)`,
    );
    await queryRunner.query(
      `CREATE INDEX ix_audit_logs_actor ON audit_logs (actor_id, created_at DESC)`,
    );
    await queryRunner.query(
      `CREATE INDEX ix_audit_logs_action ON audit_logs (action, created_at DESC)`,
    );
    await queryRunner.query(
      `CREATE INDEX ix_audit_logs_target ON audit_logs (target_type, target_id)`,
    );

    await queryRunner.query(`
      CREATE TABLE system_settings (
        key varchar(64) PRIMARY KEY,
        value jsonb NOT NULL,
        updated_by int REFERENCES users(id) ON DELETE SET NULL,
        updated_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE system_settings');
    await queryRunner.query('DROP TABLE audit_logs');
    await queryRunner.query('DROP INDEX ix_users_created_at');
    await queryRunner.query('DROP INDEX ix_users_status');
    await queryRunner.query(`
      ALTER TABLE users
        DROP COLUMN updated_at,
        DROP COLUMN created_at,
        DROP COLUMN last_login_at,
        DROP COLUMN status_changed_at,
        DROP COLUMN status_reason,
        DROP COLUMN status
    `);
    await queryRunner.query('DROP TYPE "userStatus"');
  }
}
