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

@Entity('cosplayer_exp_logs')
@Index('UQ_cosplayer_exp_logs_idempotency', ['idempotencyKey'], {
  unique: true,
})
@Index('IDX_cosplayer_exp_logs_user_action_created', [
  'userId',
  'action',
  'createdAt',
])
@Index('IDX_cosplayer_exp_logs_action_ref', ['action', 'referenceId'])
export class CosplayerExpLogEntity extends AbstractEntity {
  constructor(data?: Partial<CosplayerExpLogEntity>) {
    super();
    Object.assign(this, data);
  }

  @PrimaryGeneratedColumn('increment', {
    primaryKeyConstraintName: 'PK_cosplayer_exp_log_id',
    type: 'bigint',
  })
  id!: AutoIncrementID;

  @Column({ name: 'user_id', type: 'bigint' })
  userId!: AutoIncrementID;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'user_id',
    foreignKeyConstraintName: 'FK_cosplayer_exp_logs_user_id',
  })
  user?: Relation<UserEntity>;

  @Column({ length: 64 })
  action!: string;

  @Column({ type: 'integer' })
  points!: number;

  @Column({ name: 'idempotency_key', length: 160 })
  idempotencyKey!: string;

  @Column({ name: 'reference_id', type: 'varchar', length: 64, nullable: true })
  referenceId?: string | null;

  @Column({ type: 'boolean', default: false })
  revoked!: boolean;

  @Column({ name: 'revoked_at', type: 'timestamptz', nullable: true })
  revokedAt?: Date | null;

  @Column({ type: 'jsonb', default: () => `'{}'` })
  metadata!: Record<string, unknown>;
}
