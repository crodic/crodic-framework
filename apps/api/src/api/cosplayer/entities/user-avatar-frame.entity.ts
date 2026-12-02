import { AutoIncrementID } from '../../../common/types/common.type';
import { AbstractEntity } from '../../../database/entities/abstract.entity';
import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Relation,
} from 'typeorm';
import { UserEntity } from '../../user/entities/user.entity';
import { AvatarFrameEntity } from './avatar-frame.entity';

@Entity('user_avatar_frames')
@Index('UQ_user_avatar_frames_user_frame', ['userId', 'frameCode'], {
  unique: true,
})
@Index('IDX_user_avatar_frames_user_id', ['userId'])
export class UserAvatarFrameEntity extends AbstractEntity {
  constructor(data?: Partial<UserAvatarFrameEntity>) {
    super();
    Object.assign(this, data);
  }

  @PrimaryGeneratedColumn('increment', {
    primaryKeyConstraintName: 'PK_user_avatar_frame_id',
    type: 'bigint',
  })
  id!: AutoIncrementID;

  @Column({ name: 'user_id', type: 'bigint' })
  userId!: AutoIncrementID;

  @Column({ name: 'frame_id', type: 'bigint', nullable: true })
  frameId!: AutoIncrementID | null;

  @Column({ name: 'frame_code', type: 'varchar', length: 64 })
  frameCode!: string;

  @ManyToOne(() => AvatarFrameEntity, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'frame_id',
    foreignKeyConstraintName: 'FK_user_avatar_frames_frame_id',
  })
  frame?: Relation<AvatarFrameEntity> | null;

  @Column({ name: 'source', type: 'varchar', length: 32, default: 'admin' })
  source!: string;

  @Column({
    name: 'source_ref_id',
    type: 'varchar',
    length: 64,
    nullable: true,
  })
  sourceRefId!: string | null;

  @Column({ name: 'note', type: 'varchar', length: 240, nullable: true })
  note!: string | null;

  @Column({ name: 'expires_at', type: 'timestamptz', nullable: true })
  expiresAt!: Date | null;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'user_id',
    foreignKeyConstraintName: 'FK_user_avatar_frames_user_id',
  })
  user?: Relation<UserEntity>;
}
