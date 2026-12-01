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
import { CharacterEntity } from '../../character/entities/character.entity';
import { PostEntity } from './post.entity';

@Entity('post_characters')
@Index('UQ_post_characters_post_char', ['postId', 'characterId'], {
  unique: true,
})
@Index('IDX_post_characters_character_id', ['characterId'])
export class PostCharacterEntity extends AbstractEntity {
  constructor(data?: Partial<PostCharacterEntity>) {
    super();
    Object.assign(this, data);
  }

  @PrimaryGeneratedColumn('increment', {
    primaryKeyConstraintName: 'PK_post_character_id',
    type: 'bigint',
  })
  id!: AutoIncrementID;

  @Column({ name: 'post_id', type: 'bigint' })
  postId!: AutoIncrementID;

  @ManyToOne(() => PostEntity, (post) => post.postCharacters, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'post_id',
    foreignKeyConstraintName: 'FK_post_characters_post_id',
  })
  post?: Relation<PostEntity>;

  @Column({ name: 'character_id', type: 'bigint' })
  characterId!: AutoIncrementID;

  @ManyToOne(() => CharacterEntity, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'character_id',
    foreignKeyConstraintName: 'FK_post_characters_character_id',
  })
  character?: Relation<CharacterEntity>;

  @Column({ name: 'is_primary', type: 'boolean', default: false })
  isPrimary!: boolean;

  @Column({ name: 'sort_order', type: 'smallint', default: 0 })
  sortOrder!: number;
}
