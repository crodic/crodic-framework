import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { AdminPermissionEntity } from '../../api/admin-permission/entities/admin-permission.entity';
import { AdminRoleEntity } from '../../api/admin-role/entities/admin-role.entity';
import { AdminUserEntity } from '../../api/admin-user/entities/admin-user.entity';
import { CollectionPolicy } from '../../api/collection/collection.policy';
import { CollectionEntity } from '../../api/collection/entities/collection.entity';
import { EPostStatus } from '../../api/post/constants/post.constant';
import { PostCommentEntity } from '../../api/post/entities/post-comment.entity';
import { PostEntity } from '../../api/post/entities/post.entity';
import { PostCommentPolicy } from '../../api/post/post-comment.policy';
import { PostPolicy } from '../../api/post/post.policy';
import { UserEntity } from '../../api/user/entities/user.entity';
import { AutoIncrementID } from '../../common/types/common.type';
import { AppActions, AppSubjects } from '../../utils/permissions.constant';
import { CaslAbilityFactory } from './ability.factory';
import { AuthorizationContext } from './authorization.type';

const id = (value: string) => value as AutoIncrementID;
const factory = new CaslAbilityFactory();
const user = new UserEntity({ id: id('10') });
const member: AuthorizationContext = {
  actor: { type: 'user', user },
  ability: factory.createForUser(user),
};

function post(overrides: Partial<PostEntity> = {}): PostEntity {
  return new PostEntity({
    id: id('1'),
    authorId: id('20'),
    isPublic: true,
    status: EPostStatus.PUBLISHED,
    ...overrides,
  });
}

describe('domain authorization policies', () => {
  it.each([EPostStatus.DRAFT, EPostStatus.HIDDEN, EPostStatus.ARCHIVED])(
    'rejects anonymous and other-user access to %s posts',
    (status) => {
      expect(() => PostPolicy.assertReadable(post({ status }))).toThrow(
        NotFoundException,
      );
      expect(() =>
        new PostPolicy().authorize(member, AppActions.Read, post({ status })),
      ).toThrow(ForbiddenException);
    },
  );

  it('keeps published public reads and owner previews working', () => {
    expect(() =>
      new PostPolicy().authorize(member, AppActions.Read, post()),
    ).not.toThrow();
    expect(() =>
      PostPolicy.assertReadable(
        post({ status: EPostStatus.DRAFT, isPublic: false, authorId: user.id }),
        user.id,
      ),
    ).not.toThrow();
    expect(() => PostPolicy.assertReadable(post({ isPublic: false }))).toThrow(
      NotFoundException,
    );
  });

  it('requires ownership to update or delete a post', () => {
    for (const action of [AppActions.Update, AppActions.Delete]) {
      expect(() => new PostPolicy().authorize(member, action, post())).toThrow(
        ForbiddenException,
      );
      expect(() =>
        new PostPolicy().authorize(member, action, post({ authorId: user.id })),
      ).not.toThrow();
    }
  });

  it('protects private and deleted collections', () => {
    const collection = new CollectionEntity({
      id: id('2'),
      userId: id('20'),
      isPublic: false,
    });
    expect(() => CollectionPolicy.assertReadable(collection, user.id)).toThrow(
      NotFoundException,
    );
    expect(() =>
      new CollectionPolicy().authorize(member, AppActions.Read, collection),
    ).toThrow(ForbiddenException);
    expect(() =>
      CollectionPolicy.assertReadable(collection, id('20')),
    ).not.toThrow();
    collection.isPublic = true;
    expect(() =>
      new CollectionPolicy().authorize(member, AppActions.Read, collection),
    ).not.toThrow();
    expect(() =>
      new CollectionPolicy().authorize(member, AppActions.Update, collection),
    ).toThrow(ForbiddenException);
    collection.deletedAt = new Date();
    expect(() => CollectionPolicy.assertReadable(collection, id('20'))).toThrow(
      NotFoundException,
    );
  });

  it('checks parent post visibility for comment interactions', () => {
    const comment = new PostCommentEntity({
      id: id('3'),
      authorId: id('20'),
      post: post(),
    });
    const policy = new PostCommentPolicy();
    expect(() =>
      policy.authorize(member, AppActions.Read, comment),
    ).not.toThrow();
    comment.post = post({ isPublic: false });
    expect(() => policy.authorize(member, AppActions.Read, comment)).toThrow(
      ForbiddenException,
    );
    expect(() => policy.authorize(member, AppActions.Delete, comment)).toThrow(
      ForbiddenException,
    );
  });

  it('honors existing persisted admin permission names without granting unrelated actions', () => {
    const admin = new AdminUserEntity({
      roles: [
        new AdminRoleEntity({
          permissionEntities: [new AdminPermissionEntity({ key: 'read:POST' })],
        }),
      ],
    });
    const context: AuthorizationContext = {
      actor: { type: 'admin', user: admin },
      ability: factory.createForAdmin(admin),
    };
    expect(() =>
      new PostPolicy().authorize(context, AppActions.Read, post()),
    ).not.toThrow();
    expect(() =>
      new PostPolicy().authorize(context, AppActions.Publish, post()),
    ).toThrow(ForbiddenException);
    expect(context.ability.can(AppActions.Read, AppSubjects.User)).toBe(false);
    expect(member.ability.can(AppActions.Manage, AppSubjects.All)).toBe(false);
  });
});
