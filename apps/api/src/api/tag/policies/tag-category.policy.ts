import { ForbiddenException } from '@nestjs/common';
import { AuthorizationContext } from '../../../shared/casl/authorization.type';
import { EntityPolicy } from '../../../shared/casl/entity.policy';
import { AppActions, AppSubjects } from '../../../utils/permissions.constant';
import { TagCategoryEntity } from '../entities/tag-category.entity';

export class TagCategoryPolicy extends EntityPolicy<TagCategoryEntity> {
  readonly subject = AppSubjects.Tag;
  get entity(): string {
    return 'TagCategoryEntity';
  }

  protected assertInvariant(
    _context: AuthorizationContext,
    action: AppActions,
    category?: TagCategoryEntity,
  ): void {
    if (action === AppActions.Delete && category?.isSystem) {
      throw new ForbiddenException('System tag categories cannot be deleted');
    }
  }
}
