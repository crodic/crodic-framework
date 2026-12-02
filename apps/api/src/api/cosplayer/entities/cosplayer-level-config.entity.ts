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
import { AvatarFrameEntity } from './avatar-frame.entity';

@Entity('cosplayer_level_configs')
@Index('UQ_cosplayer_level_configs_level', ['level'], { unique: true })
export class CosplayerLevelConfigEntity extends AbstractEntity {
  constructor(data?: Partial<CosplayerLevelConfigEntity>) {
    super();
    Object.assign(this, data);
  }

  @PrimaryGeneratedColumn('increment', {
    primaryKeyConstraintName: 'PK_cosplayer_level_config_id',
    type: 'bigint',
  })
  id!: AutoIncrementID;

  @Column({ name: 'level', type: 'smallint' })
  level!: number;

  @Column({ name: 'min_exp', type: 'integer', default: 0 })
  minExp!: number;

  @Column({ name: 'title', type: 'varchar', length: 120 })
  title!: string;

  @Column({ name: 'title_key', type: 'varchar', length: 64, nullable: true })
  titleKey!: string | null;

  @Column({ name: 'frame_id', type: 'bigint', nullable: true })
  frameId!: AutoIncrementID | null;

  @Column({ name: 'frame_code', type: 'varchar', length: 64, nullable: true })
  frameCode!: string | null;

  @ManyToOne(() => AvatarFrameEntity, { onDelete: 'SET NULL' })
  @JoinColumn({
    name: 'frame_id',
    foreignKeyConstraintName: 'FK_cosplayer_level_configs_frame_id',
  })
  frame?: Relation<AvatarFrameEntity> | null;
}
