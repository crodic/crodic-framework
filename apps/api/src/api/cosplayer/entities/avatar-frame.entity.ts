import { AutoIncrementID } from '../../../common/types/common.type';
import { AbstractEntity } from '../../../database/entities/abstract.entity';
import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

@Entity('avatar_frames')
@Index('UQ_avatar_frames_code', ['code'], { unique: true })
export class AvatarFrameEntity extends AbstractEntity {
  constructor(data?: Partial<AvatarFrameEntity>) {
    super();
    Object.assign(this, data);
  }

  @PrimaryGeneratedColumn('increment', {
    primaryKeyConstraintName: 'PK_avatar_frame_id',
    type: 'bigint',
  })
  id!: AutoIncrementID;

  @Column({ name: 'code', type: 'varchar', length: 64 })
  code!: string;

  @Column({ name: 'name', type: 'varchar', length: 120 })
  name!: string;

  @Column({ name: 'name_key', type: 'varchar', length: 64, nullable: true })
  nameKey!: string | null;

  @Column({ name: 'svg_preset', type: 'varchar', length: 64, nullable: true })
  svgPreset!: string | null;

  @Column({ name: 'svg_code', type: 'text', nullable: true })
  svgCode!: string | null;

  @Column({ name: 'image_url', type: 'text', nullable: true })
  imageUrl!: string | null;

  @Column({ name: 'is_animated', type: 'boolean', default: false })
  isAnimated!: boolean;

  @Column({ name: 'scale_ratio', type: 'double precision', default: 1.3 })
  scaleRatio!: number;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @Column({ name: 'sort_order', type: 'integer', default: 0 })
  sortOrder!: number;
}
