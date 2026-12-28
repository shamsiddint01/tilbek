import {
  BaseEntity,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../../auth/entities/user.entity';
import { Word } from '../../dictionary/entities/word.entity';

/** One answer in a daily review. Rows are only ever added. */
@Entity('word_reviews')
@Index('ix_word_reviews_user_time', ['userId', 'reviewedAt'])
export class WordReview extends BaseEntity {
  // bigint comes back from pg as a string.
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: string;

  @Column({ name: 'user_id', type: 'int' })
  userId: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Index('ix_word_reviews_word')
  @Column({ name: 'word_id', type: 'int' })
  wordId: number;

  @ManyToOne(() => Word, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'word_id' })
  word: Word;

  @Column({ name: 'is_correct', type: 'boolean' })
  isCorrect: boolean;

  /** The step the word was on when it was answered. */
  @Column({ name: 'review_step', type: 'smallint' })
  reviewStep: number;

  @CreateDateColumn({
    name: 'reviewed_at',
    type: 'timestamptz',
    default: () => 'CURRENT_TIMESTAMP',
  })
  reviewedAt: Date;
}
