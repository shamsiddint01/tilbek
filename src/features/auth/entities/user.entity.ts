import {
  BaseEntity,
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { UserRole } from './user-role.entity';
import { UserPermission } from './user-permission.entity';
import { Gender, UserStatus } from '../../../core/database/enums';
import { UserWordProgress } from '../../learning/entities/user-word-progress.entity';
import { WordListCategory } from '../../learning/entities/word-list-category.entity';

@Entity('users')
export class User extends BaseEntity {
  @PrimaryGeneratedColumn({ type: 'int' })
  id: number;

  @Column({ length: 64, unique: true })
  username: string;

  @Column({ name: 'first_name', type: 'varchar', length: 32 })
  firstName: string;

  @Column({ name: 'last_name', type: 'varchar', length: 32 })
  lastName: string;

  @Column({
    name: 'profile_image',
    type: 'varchar',
    length: 256,
    nullable: true,
  })
  profileImage: string | null;

  @Column({ type: 'enum', enum: Gender, enumName: 'gender' })
  gender: Gender;

  @Column({ name: 'birth_date', type: 'date' })
  birthDate: string;

  @Column({ type: 'varchar', length: 128 })
  password: string;

  @Column({ name: 'phone_number', type: 'varchar', length: 32 })
  phoneNumber: string;

  @Column({
    type: 'enum',
    enum: UserStatus,
    enumName: 'userStatus',
    default: UserStatus.active,
  })
  status: UserStatus;

  @Column({
    name: 'status_reason',
    type: 'varchar',
    length: 256,
    nullable: true,
  })
  statusReason: string | null;

  @Column({ name: 'status_changed_at', type: 'timestamptz', nullable: true })
  statusChangedAt: Date | null;

  @Column({ name: 'last_login_at', type: 'timestamptz', nullable: true })
  lastLoginAt: Date | null;

  /** Sign-ins made before this moment no longer count. */
  @Column({ name: 'signed_out_at', type: 'timestamptz', nullable: true })
  signedOutAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @OneToMany(() => UserRole, (userRole) => userRole.user)
  roles: UserRole[];

  @OneToMany(() => UserPermission, (userPermission) => userPermission.user)
  permissions: UserPermission[];

  @OneToMany(() => UserWordProgress, (progress) => progress.user)
  progress: UserWordProgress[];

  @OneToMany(() => WordListCategory, (category) => category.user)
  wordListCategories: WordListCategory[];
}
