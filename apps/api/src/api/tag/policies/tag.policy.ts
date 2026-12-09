import { ForbiddenException } from '@nestjs/common';
import { AuthorizationContext } from '../../../shared/casl/authorization.type';
import { EntityPolicy } from '../../../shared/casl/entity.policy';
import { AppActions, AppSubjects } from '../../../utils/permissions.constant';
import { TagEntity } from '../entities/tag.entity';

export class TagPolicy extends EntityPolicy<TagEntity> {
  readonly subject = AppSubjects.Tag;

  get entity(): string {
    return 'TagEntity';
  }

  protected assertInvariant(
    _context: AuthorizationContext,
    action: AppActions,
    tag?: TagEntity,
  ): void {
    if (action === AppActions.Delete && tag?.isSystem) {
      throw new ForbiddenException('System-protected tags cannot be deleted');
    }
  }
}
