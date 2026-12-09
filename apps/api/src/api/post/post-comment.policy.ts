import { AuthorizationContext } from '../../shared/casl/authorization.type';
import { EntityPolicy } from '../../shared/casl/entity.policy';
import { AppActions, AppSubjects } from '../../utils/permissions.constant';
import { PostCommentEntity } from './entities/post-comment.entity';
import { PostPolicy } from './post.policy';

export class PostCommentPolicy extends EntityPolicy<PostCommentEntity> {
  readonly subject = AppSubjects.Comment;

  get entity(): string {
    return 'PostCommentEntity';
  }

  protected condition(
    context: AuthorizationContext,
    _action: AppActions,
    record?: PostCommentEntity,
  ): boolean {
    if (context.actor.type === 'admin') return true;
    if (_action === AppActions.Read) {
      return (
        !!record?.post && PostPolicy.canRead(record.post, context.actor.user.id)
      );
    }
    return !record || this.isOwner(context, { userId: record.authorId });
  }
}
