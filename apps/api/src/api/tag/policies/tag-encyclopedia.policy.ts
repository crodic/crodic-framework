import { EntityPolicy } from '../../../shared/casl/entity.policy';
import { AppSubjects } from '../../../utils/permissions.constant';
import { TagEncyclopediaEntity } from '../entities/tag-encyclopedia.entity';

export class TagEncyclopediaPolicy extends EntityPolicy<TagEncyclopediaEntity> {
  readonly subject = AppSubjects.TagEncyclopedia;

  get entity(): string {
    return 'TagEncyclopediaEntity';
  }
}
