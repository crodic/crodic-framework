import { NotFoundException } from '@nestjs/common';
import { AutoIncrementID } from '../../common/types/common.type';
import { AuthorizationContext } from '../../shared/casl/authorization.type';
import { EntityPolicy } from '../../shared/casl/entity.policy';
import { AppActions, AppSubjects } from '../../utils/permissions.constant';
import { EPostStatus } from './constants/post.constant';
import { PostEntity } from './entities/post.entity';

export class PostPolicy extends EntityPolicy<PostEntity> {
  readonly subject = AppSubjects.Post;
  readonly actions = [...this.defaultActions, AppActions.Publish];

  get entity(): string {
    return 'PostEntity';
  }

  static canRead(post: PostEntity, userId?: AutoIncrementID): boolean {
    return (
      !post.deletedAt &&
      ((userId != null && String(post.authorId) === String(userId)) ||
        (post.isPublic && post.status === EPostStatus.PUBLISHED))
    );
  }

  static assertReadable(
    post: PostEntity | null,
    userId?: AutoIncrementID,
  ): asserts post is PostEntity {
    if (!post || !PostPolicy.canRead(post, userId)) {
      throw new NotFoundException('Post not found');
    }
  }

  protected condition(
    context: AuthorizationContext,
    action: AppActions,
    post?: PostEntity,
  ): boolean {
    if (context.actor.type === 'admin') return true;
    if (!post)
      return action === AppActions.Create || action === AppActions.Read;
    return action === AppActions.Read
      ? PostPolicy.canRead(post, context.actor.user.id)
      : this.isOwner(context, { userId: post.authorId });
  }
}
