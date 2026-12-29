import { MigrationInterface, QueryRunner } from 'typeorm';

/** Lets a user with word lists be deleted: the lists go with their category. */
export class DeleteUserWordLists20261229120000 implements MigrationInterface {
  name = 'DeleteUserWordLists20261229120000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await this.replace(queryRunner, 'ON DELETE CASCADE');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await this.replace(queryRunner, '');
  }

  private async replace(queryRunner: QueryRunner, onDelete: string) {
    await queryRunner.query(`
      ALTER TABLE word_lists
        DROP CONSTRAINT word_lists_category_id_fkey,
        ADD CONSTRAINT word_lists_category_id_fkey
          FOREIGN KEY (category_id) REFERENCES word_list_categories(id) ${onDelete}
    `);
  }
}
