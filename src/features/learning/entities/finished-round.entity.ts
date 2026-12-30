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
import type { RoundActivity } from '../badges';

/** A finished round of a game, of speaking or of listening. */
@Entity('finished_rounds')
@Index('ix_finished_rounds_user_time', ['userId', 'finishedAt'])
export class FinishedRound extends BaseEntity {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: string;

  @Column({ name: 'user_id', type: 'int' })
  userId: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ type: 'varchar', length: 16 })
  activity: RoundActivity;

  @CreateDateColumn({ name: 'finished_at', type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
  finishedAt: Date;
}
