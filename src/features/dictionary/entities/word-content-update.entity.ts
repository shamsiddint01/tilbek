import { Column, Entity, PrimaryColumn } from 'typeorm';

/** The text from the code that a word already received, so it is given only once. */
@Entity('word_content_updates')
export class WordContentUpdate {
  /** Level and word, like "a2:behavior". */
  @PrimaryColumn({ type: 'varchar', length: 160 })
  key: string;

  @Column({ type: 'jsonb' })
  content: {
    word: string;
    partOfSpeech: string;
    translations: readonly string[];
    definition: string;
    example: string;
  };

  @Column({ name: 'applied_at', type: 'timestamptz', default: () => 'now()' })
  appliedAt: Date;
}
