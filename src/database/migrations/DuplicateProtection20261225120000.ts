import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * A permission and a relation rule can each be saved only once.
 *
 * Nothing is deleted. If duplicates already exist the migration stops and
 * names them, because choosing which row to keep is a human decision.
 */
export class DuplicateProtection20261225120000 implements MigrationInterface {
  name = 'DuplicateProtection20261225120000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await this.assertNoDuplicates(
      queryRunner,
      'permissions',
      `SELECT resource || ':' || action AS label, array_agg(id ORDER BY id) AS ids
       FROM permissions GROUP BY resource, action HAVING COUNT(*) > 1`,
    );
    await this.assertNoDuplicates(
      queryRunner,
      'relation_rules',
      `SELECT concat_ws(' ', 'language', language_id, 'part of speech',
          source_part_of_speech_id, 'to', target_part_of_speech_id,
          relation_type::text) AS label,
        array_agg(id ORDER BY id) AS ids
       FROM relation_rules
       GROUP BY language_id, source_part_of_speech_id,
         target_part_of_speech_id, relation_type
       HAVING COUNT(*) > 1`,
    );

    await queryRunner.query(`
      ALTER TABLE permissions
        ADD CONSTRAINT uq_permissions_resource_action UNIQUE (resource, action)
    `);
    await queryRunner.query(`
      ALTER TABLE relation_rules
        ADD CONSTRAINT uq_relation_rules_language_pos_type UNIQUE (
          language_id, source_part_of_speech_id,
          target_part_of_speech_id, relation_type
        )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE relation_rules DROP CONSTRAINT uq_relation_rules_language_pos_type`,
    );
    await queryRunner.query(
      `ALTER TABLE permissions DROP CONSTRAINT uq_permissions_resource_action`,
    );
  }

  private async assertNoDuplicates(
    queryRunner: QueryRunner,
    table: string,
    query: string,
  ): Promise<void> {
    const rows: { label: string; ids: number[] }[] =
      await queryRunner.query(query);
    if (rows.length === 0) return;
    const details = rows
      .map((row) => `${row.label} (ids ${row.ids.join(', ')})`)
      .join('; ');
    throw new Error(
      `Table ${table} has duplicate rows. Keep one of each, then run the migration again: ${details}`,
    );
  }
}
