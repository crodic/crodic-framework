import { AutoIncrementID } from '../../../common/types/common.type';
import { AbstractEntity } from '../../../database/entities/abstract.entity';
import {
  Column,
  DeleteDateColumn,
  Entity,
  Index,
  OneToMany,
  PrimaryGeneratedColumn,
  Relation,
} from 'typeorm';
import {
  EEntitySafetyRating,
  EEntityStatus,
  ESeriesMediaType,
  LocalizedContentMap,
} from '../constants/series.constant';
import { CharacterEntity } from '../../character/entities/character.entity';

@Entity('series')
@Index('UQ_series_slug', ['slug'], {
  unique: true,
  where: '"deleted_at" IS NULL',
})
@Index('UQ_series_normalized_name', ['normalizedName'], {
  unique: true,
  where: '"deleted_at" IS NULL',
})
@Index('IDX_series_unaccented_name', ['unaccentedName'])
@Index('IDX_series_status_posts', ['status', 'postsCount'])
export class SeriesEntity extends AbstractEntity {
  constructor(data?: Partial<SeriesEntity>) {
    super();
    Object.assign(this, data);
  }

  @PrimaryGeneratedColumn('increment', {
    primaryKeyConstraintName: 'PK_series_id',
    type: 'bigint',
  })
  id!: AutoIncrementID;

  @Column({ length: 140 })
  slug!: string;

  @Column({ length: 160 })
  name!: string;

  @Column({ name: 'normalized_name', length: 180 })
  normalizedName!: string;

  @Column({ name: 'unaccented_name', length: 180 })
  unaccentedName!: string;

  @Column({
    name: 'media_type',
    type: 'enum',
    enum: ESeriesMediaType,
    enumName: 'series_media_type_enum',
    default: ESeriesMediaType.OTHER,
  })
  mediaType!: ESeriesMediaType;

  @Column({
    name: 'poster_url',
    type: 'varchar',
    length: 500,
    nullable: true,
  })
  posterUrl?: string | null;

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

  @Column({ name: 'characters_count', type: 'integer', default: 0 })
  charactersCount!: number;

  @Column({ name: 'posts_count', type: 'integer', default: 0 })
  postsCount!: number;

  @OneToMany(() => CharacterEntity, (character) => character.series)
  characters?: Relation<CharacterEntity[]>;

  @DeleteDateColumn({
    name: 'deleted_at',
    type: 'timestamptz',
    nullable: true,
  })
  deletedAt?: Date | null;
}
