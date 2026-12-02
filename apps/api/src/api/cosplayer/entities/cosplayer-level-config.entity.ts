import { AutoIncrementID } from '../../../common/types/common.type';
import { AbstractEntity } from '../../../database/entities/abstract.entity';
import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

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

  @Column({ name: 'frame_code', type: 'varchar', length: 64, nullable: true })
  frameCode!: string | null;
}
