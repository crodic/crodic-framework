import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  NotFoundException,
  SetMetadata,
} from '@nestjs/common';
import { DataSource, ObjectLiteral } from 'typeorm';
import { AuthorizationRequest } from '../../../shared/casl/authorization.type';
import { PostEntity } from '../../post/entities/post.entity';
import { PostPolicy } from '../../post/post.policy';
import { ETaggableEntityType } from '../constants/tag.constant';

const ENTITY_TAG_OWNER = 'entity_tag_owner';
export const RequireEntityTagOwner = () => SetMetadata(ENTITY_TAG_OWNER, true);

const entityNames: Record<ETaggableEntityType, string> = {
  [ETaggableEntityType.POST]: 'PostEntity',
  [ETaggableEntityType.ARTWORK]: 'PostEntity',
  [ETaggableEntityType.EVENT]: 'EventEntity',
  [ETaggableEntityType.CMS_PAGE]: 'CmsPageEntity',
  [ETaggableEntityType.FILE]: 'FileEntity',
  [ETaggableEntityType.COSPLAYER_PROFILE]: 'CosplayerProfileEntity',
};

/** Resolve the tagged resource before exposing tags or changing its governance. */
@Injectable()
export class EntityTagAccessGuard implements CanActivate {
  constructor(private readonly dataSource: DataSource) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthorizationRequest>();
    const entityType = request.params.entityType as
      ETaggableEntityType | undefined;
    if (!entityType) return true;
    const entityName = entityNames[entityType];
    if (!entityName) throw new NotFoundException('Tagged resource not found');
    const record = await this.dataSource
      .getRepository<ObjectLiteral>(entityName)
      .findOneBy({ id: request.params.entityId });
    if (!record) throw new NotFoundException('Tagged resource not found');
    const actor = request.authorizationActor;
    const userId = actor?.type === 'user' ? actor.user.id : undefined;
    let ownerId: unknown;
    let readable: boolean;
    switch (entityType) {
      case ETaggableEntityType.POST:
      case ETaggableEntityType.ARTWORK:
        ownerId = record.authorId;
        readable = PostPolicy.canRead(record as PostEntity, userId);
        break;
      case ETaggableEntityType.COSPLAYER_PROFILE:
        ownerId = record.userId;
        readable = true;
        break;
      case ETaggableEntityType.EVENT:
        readable = record.status !== 'draft';
        break;
      case ETaggableEntityType.CMS_PAGE:
        readable = record.status === 'published';
        break;
      case ETaggableEntityType.FILE:
        readable =
          record.visibility !== 'private' &&
          !['local', 's3-private'].includes(record.disk);
        break;
    }
    if (!readable) throw new NotFoundException('Tagged resource not found');
    if (
      Reflect.getMetadata(ENTITY_TAG_OWNER, context.getHandler()) === true &&
      (userId == null || ownerId == null || String(ownerId) !== String(userId))
    ) {
      throw new ForbiddenException(
        'Only the resource owner can manage tag locks and order',
      );
    }
    return true;
  }
}
