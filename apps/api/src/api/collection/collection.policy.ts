import { NotFoundException } from '@nestjs/common';
import { AutoIncrementID } from '../../common/types/common.type';
import { AuthorizationContext } from '../../shared/casl/authorization.type';
import { EntityPolicy } from '../../shared/casl/entity.policy';
import { AppActions, AppSubjects } from '../../utils/permissions.constant';
import { CollectionEntity } from './entities/collection.entity';

export class CollectionPolicy extends EntityPolicy<CollectionEntity> {
  readonly subject = AppSubjects.Collection;

  get entity(): string {
    return 'CollectionEntity';
  }

  static assertReadable(
    collection: CollectionEntity | null,
    userId: AutoIncrementID,
  ): asserts collection is CollectionEntity {
    if (
      !collection ||
      collection.deletedAt ||
      (!collection.isPublic && String(collection.userId) !== String(userId))
    ) {
      throw new NotFoundException('Collection not found');
    }
  }

  protected condition(
    context: AuthorizationContext,
    action: AppActions,
    collection?: CollectionEntity,
  ): boolean {
    if (context.actor.type !== 'user') return false;
    if (!collection)
      return action === AppActions.Create || action === AppActions.Read;
    return (
      this.isOwner(context, { userId: collection.userId }) ||
      (action === AppActions.Read &&
        collection.isPublic &&
        !collection.deletedAt)
    );
  }
}
