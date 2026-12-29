import { BaseEntity, Column, Entity, JoinColumn, OneToOne, PrimaryColumn } from 'typeorm';
import { CefrLevel } from '../../../core/database/enums';
import { User } from '../../auth/entities/user.entity';

/** What a learner chose for themselves. Without a row nothing is chosen yet. */
@Entity('learner_settings')
export class LearnerSettings extends BaseEntity {
  @PrimaryColumn({ name: 'user_id', type: 'int' })
  userId: number;

  @OneToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  /** Answers a day. */
  @Column({ name: 'daily_goal', type: 'smallint', nullable: true })
  dailyGoal: number | null;

  /** Where to start, from the level test. */
  @Column({ type: 'enum', enum: CefrLevel, enumName: 'cefrLevel', nullable: true })
  level: CefrLevel | null;
}
