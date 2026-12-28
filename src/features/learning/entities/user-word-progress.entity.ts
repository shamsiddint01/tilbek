import {
  BaseEntity,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
} from 'typeorm';
import { LearningStatus } from '../../../core/database/enums';
import { User } from '../../auth/entities/user.entity';
import { Word } from '../../dictionary/entities/word.entity';

@Entity('user_word_progress')
@Index('ix_user_word_progress_next_review', ['userId', 'nextReviewAt'])
export class UserWordProgress extends BaseEntity {
  @PrimaryColumn({ name: 'user_id', type: 'int' })
  userId: number;

  @ManyToOne(() => User, (user) => user.progress, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @PrimaryColumn({ name: 'word_id', type: 'int' })
  wordId: number;

  @ManyToOne(() => Word, (word) => word.progress)
  @JoinColumn({ name: 'word_id' })
  word: Word;

  @Column({
    type: 'enum',
    enum: LearningStatus,
    enumName: 'learningStatus',
    default: LearningStatus.new,
  })
  status: LearningStatus;

  /** Correct answers in a row, which decide the next interval. */
  @Column({ name: 'review_step', type: 'smallint', default: 0 })
  reviewStep: number;

  @Column({ name: 'last_reviewed_at', type: 'timestamptz', nullable: true })
  lastReviewedAt: Date | null;

  @Column({ name: 'next_review_at', type: 'timestamptz', nullable: true })
  nextReviewAt: Date | null;
}
