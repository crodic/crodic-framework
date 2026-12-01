import { AutoIncrementID } from '../../../common/types/common.type';
import { AbstractEntity } from '../../../database/entities/abstract.entity';
import {
  Column,
  DeleteDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Relation,
} from 'typeorm';
import {
  EEntitySafetyRating,
  EEntityStatus,
  LocalizedContentMap,
} from '../../series/constants/series.constant';
import { SeriesEntity } from '../../series/entities/series.entity';

@Entity('characters')
@Index('UQ_characters_slug', ['slug'], {
  unique: true,
  where: '"deleted_at" IS NULL',
})
@Index('UQ_characters_series_normalized', ['seriesId', 'normalizedName'], {
  unique: true,
  where: '"deleted_at" IS NULL AND "series_id" IS NOT NULL',
})
@Index('UQ_characters_standalone_normalized', ['normalizedName'], {
  unique: true,
  where: '"deleted_at" IS NULL AND "series_id" IS NULL',
})
@Index('IDX_characters_unaccented_name', ['unaccentedName'])
@Index('IDX_characters_series_id', ['seriesId'])
@Index('IDX_characters_status_posts', ['status', 'postsCount'])
export class CharacterEntity extends AbstractEntity {
  constructor(data?: Partial<CharacterEntity>) {
    super();
    Object.assign(this, data);
  }

  @PrimaryGeneratedColumn('increment', {
    primaryKeyConstraintName: 'PK_character_id',
    type: 'bigint',
  })
  id!: AutoIncrementID;

  @Column({ name: 'series_id', type: 'bigint', nullable: true })
  seriesId?: AutoIncrementID | null;

  @ManyToOne(() => SeriesEntity, (series) => series.characters, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({
    name: 'series_id',
    foreignKeyConstraintName: 'FK_characters_series_id',
  })
  series?: Relation<SeriesEntity> | null;

  @Column({ length: 140 })
  slug!: string;

  @Column({ length: 160 })
  name!: string;

  @Column({ name: 'normalized_name', length: 180 })
  normalizedName!: string;

  @Column({ name: 'unaccented_name', length: 180 })
  unaccentedName!: string;

  @Column({
    name: 'avatar_url',
    type: 'varchar',
    length: 500,
    nullable: true,
  })
  avatarUrl?: string | null;

  @Column({
    name: 'banner_url',
    type: 'varchar',
    length: 500,
    nullable: true,
  })
  bannerUrl?: string | null;

  @Column({ type: 'jsonb', default: () => `'{}'` })
  translations!: LocalizedContentMap;

  @Column({ type: 'jsonb', default: () => `'[]'` })
  aliases!: string[];

  @Column({
    name: 'safety_rating',
    type: 'enum',
    enum: EEntitySafetyRating,
    enumName: 'entity_safety_rating_enum',
    default: EEntitySafetyRating.SAFE,
  })
  safetyRating!: EEntitySafetyRating;

  @Column({
    type: 'enum',
    enum: EEntityStatus,
    enumName: 'entity_status_enum',
    default: EEntityStatus.ACTIVE,
  })
  status!: EEntityStatus;

  @Column({ name: 'is_official', type: 'boolean', default: false })
  isOfficial!: boolean;

  @Column({ name: 'posts_count', type: 'integer', default: 0 })
  postsCount!: number;

  @Column({ name: 'cosplayers_count', type: 'integer', default: 0 })
  cosplayersCount!: number;

  @DeleteDateColumn({
    name: 'deleted_at',
    type: 'timestamptz',
    nullable: true,
  })
  deletedAt?: Date | null;
}
