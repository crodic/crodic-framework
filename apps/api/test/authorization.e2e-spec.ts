import { CollectionItemEntity } from '../src/api/collection/entities/collection-item.entity';
import { PostMediaEntity } from '../src/api/post/entities/post-media.entity';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from '@jest/globals';
import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AdminPermissionEntity } from '../src/api/admin-permission/entities/admin-permission.entity';
import { AdminRoleEntity } from '../src/api/admin-role/entities/admin-role.entity';
import { AdminUserEntity } from '../src/api/admin-user/entities/admin-user.entity';
import { UserSessionEntity } from '../src/api/auth/entities/user-session.entity';
import { CollectionEntity } from '../src/api/collection/entities/collection.entity';
import { EPostStatus } from '../src/api/post/constants/post.constant';
import { PostEntity } from '../src/api/post/entities/post.entity';
import { UserEntity } from '../src/api/user/entities/user.entity';
import { cleanDatabase, createTestApp, getAdminAuthToken } from './test-utils';

// Exercise the real authentication strategies, policy guards and database queries.
describe('API authorization boundaries (e2e)', () => {
  let app: INestApplication;
  let source: DataSource;
  let owner: UserEntity;
  let ownerToken: string;
  let readerToken: string;
  let post: PostEntity;

  async function member(
    email: string,
  ): Promise<{ user: UserEntity; token: string }> {
    const repo = source.getRepository(UserEntity);
    const user = await repo.save(
      repo.create({
        firstName: 'Policy',
        lastName: 'Test',
        email,
        verifiedAt: new Date(),
      }),
    );
    const sessions = source.getRepository(UserSessionEntity);
    const session = await sessions.save(
      sessions.create({ userId: user.id, hash: randomUUID() }),
    );
    const token = app.get(JwtService).sign(
      { id: user.id, sessionId: session.id, hash: session.hash },
      {
        secret: app.get(ConfigService).getOrThrow<string>('auth.userSecret'),
        expiresIn: '1h',
      },
    );
    return { user, token };
  }

  beforeAll(async () => {
    app = await createTestApp();
    source = app.get(DataSource);
  });

  beforeEach(async () => {
    await cleanDatabase(source);
    const first = await member('policy-owner@example.com');
    owner = first.user;
    ownerToken = first.token;
    readerToken = (await member('policy-reader@example.com')).token;
    const posts = source.getRepository(PostEntity);
    post = await posts.save(
      posts.create({
        authorId: owner.id,
        title: 'Policy post',
        coverImageUrl: '/policy-test-cover.jpg',
        slug: 'policy-post',
        isPublic: true,
        status: EPostStatus.PUBLISHED,
      }),
    );
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  it.each([EPostStatus.DRAFT, EPostStatus.HIDDEN, EPostStatus.ARCHIVED])(
    'hides %s posts from anonymous callers and unrelated members',
    async (status) => {
      await source.getRepository(PostEntity).update(post.id, { status });
      await request(app.getHttpServer())
        .get(`/api/v1/public/posts/${post.slug}?trackView=false`)
        .expect(404);
      await request(app.getHttpServer())
        .get(`/api/v1/public/posts/${post.id}?trackView=false`)
        .auth(readerToken, { type: 'bearer' })
        .expect(404);
      await request(app.getHttpServer())
        .get(`/api/v1/public/posts/${post.slug}?trackView=false`)
        .auth(ownerToken, { type: 'bearer' })
        .expect(200);
    },
  );

  it('preserves published public reads while protecting private posts and comments', async () => {
    await request(app.getHttpServer())
      .get(`/api/v1/public/posts/${post.slug}?trackView=false`)
      .expect(200);
    await source.getRepository(PostEntity).update(post.id, { isPublic: false });
    await request(app.getHttpServer())
      .get(`/api/v1/public/posts/${post.slug}?trackView=false`)
      .expect(404);
    await request(app.getHttpServer())
      .get(`/api/v1/public/posts/${post.id}/comments`)
      .expect(404);
  });

  it('allows only the owner to read a private collection and hides deleted collection items', async () => {
    const repo = source.getRepository(CollectionEntity);
    const collection = await repo.save(
      repo.create({
        userId: owner.id,
        title: 'Private collection',
        slug: 'private',
        isPublic: false,
      }),
    );
    const url = `/api/v1/collections/${collection.id}/items`;
    await request(app.getHttpServer())
      .get(url)
      .auth(readerToken, { type: 'bearer' })
      .expect(403);
    await request(app.getHttpServer())
      .get(url)
      .auth(ownerToken, { type: 'bearer' })
      .expect(200);
    await repo.softDelete(collection.id);
    await request(app.getHttpServer())
      .get(url)
      .auth(ownerToken, { type: 'bearer' })
      .expect(404);
  });

  it('does not expose media from a different private post through legacy collection items', async () => {
    const posts = source.getRepository(PostEntity);
    const privatePost = await posts.save(
      posts.create({
        authorId: owner.id,
        title: 'Private media',
        slug: 'private-media',
        coverImageUrl: '/private-cover.jpg',
        isPublic: false,
        status: EPostStatus.PUBLISHED,
      }),
    );
    const mediaRepo = source.getRepository(PostMediaEntity);
    const media = await mediaRepo.save(
      mediaRepo.create({
        postId: privatePost.id,
        url: '/private-image.jpg',
        sortOrder: 0,
      }),
    );
    const collections = source.getRepository(CollectionEntity);
    const collection = await collections.save(
      collections.create({
        userId: owner.id,
        title: 'Public collection',
        slug: 'public',
        isPublic: true,
      }),
    );
    const items = source.getRepository(CollectionItemEntity);
    await items.save(
      items.create({
        collectionId: collection.id,
        postId: post.id,
        postMediaId: media.id,
      }),
    );
    const result = await request(app.getHttpServer())
      .get(`/api/v1/collections/${collection.id}/items`)
      .auth(readerToken, { type: 'bearer' })
      .expect(200);
    expect(result.body.data).toHaveLength(1);
    expect(result.body.data[0].mediaUrl).toBe(post.coverImageUrl);
  });

  it('prevents editing another creator post and taking over tag governance', async () => {
    await request(app.getHttpServer())
      .patch(`/api/v1/posts/${post.id}`)
      .auth(readerToken, { type: 'bearer' })
      .send({ title: 'Unauthorized edit' })
      .expect(403);
    await request(app.getHttpServer())
      .patch(`/api/v1/entity-tags/post/${post.id}/governance`)
      .auth(readerToken, { type: 'bearer' })
      .send({ tagEditLocked: true })
      .expect(403);
    expect(
      (await source.getRepository(PostEntity).findOneByOrFail({ id: post.id }))
        .title,
    ).toBe('Policy post');
  });

  it('requires admin authorization for settings and sortable-image writes', async () => {
    await request(app.getHttpServer())
      .put('/api/v1/settings/platform/kosume')
      .send({ auto_approve_posts: true })
      .expect(401);
    await request(app.getHttpServer())
      .post('/api/v1/files/sortable-images/policy')
      .send({ items: '[]' })
      .expect(401);
    await request(app.getHttpServer())
      .get('/api/v1/admin/analytics/overview')
      .auth(readerToken, { type: 'bearer' })
      .expect(401);
  });

  it('denies admin operations outside the assigned role permissions', async () => {
    const token = await getAdminAuthToken(app);
    const permissions = source.getRepository(AdminPermissionEntity);
    const permission = await permissions.save(
      permissions.create({
        key: 'read:POST',
        name: 'Read posts',
        group: 'Posts',
      }),
    );
    const roles = source.getRepository(AdminRoleEntity);
    const role = await roles.save(
      roles.create({ name: 'Post reader', permissionEntities: [permission] }),
    );
    const admins = source.getRepository(AdminUserEntity);
    const admin = await admins.findOneByOrFail({
      email: 'admin-e2e@example.com',
    });
    admin.roles = [role];
    await admins.save(admin);
    await request(app.getHttpServer())
      .get('/api/v1/admin/posts')
      .auth(token, { type: 'bearer' })
      .expect(200);
    await request(app.getHttpServer())
      .get('/api/v1/admin/series')
      .auth(token, { type: 'bearer' })
      .expect(403);
    await request(app.getHttpServer())
      .get('/api/v1/admin/analytics/overview')
      .auth(token, { type: 'bearer' })
      .expect(403);
  });

  it('preserves authorized access to trashed user details for restore workflows', async () => {
    const token = await getAdminAuthToken(app);
    await source.getRepository(UserEntity).softDelete(owner.id);
    await request(app.getHttpServer())
      .get(`/api/v1/users/${owner.id}`)
      .auth(token, { type: 'bearer' })
      .expect(200);
  });

  it('keeps persisted manage:all access working with the new policies', async () => {
    const token = await getAdminAuthToken(app);
    await request(app.getHttpServer())
      .get('/api/v1/admin/series')
      .auth(token, { type: 'bearer' })
      .expect(200);
    await request(app.getHttpServer())
      .get('/api/v1/admin/characters')
      .auth(token, { type: 'bearer' })
      .expect(200);
  });
});
