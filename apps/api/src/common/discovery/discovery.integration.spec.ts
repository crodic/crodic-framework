import { BadRequestException } from '@nestjs/common';
import { DataSource, QueryRunner, ObjectLiteral, EntityTarget } from 'typeorm';
import { SnakeNamingStrategy } from '../../database/naming-strategies/snake-naming.strategy';
import { CosplayerService } from '../../api/cosplayer/services/cosplayer.service';
import { PostService } from '../../api/post/services/post.service';
import { PostEntity } from '../../api/post/entities/post.entity';
import { PostMediaEntity } from '../../api/post/entities/post-media.entity';
import { PostLikeEntity } from '../../api/post/entities/post-like.entity';
import { PostCommentEntity } from '../../api/post/entities/post-comment.entity';
import { PostCommentLikeEntity } from '../../api/post/entities/post-comment-like.entity';
import { UserEntity } from '../../api/user/entities/user.entity';
import { CosplayerProfileEntity } from '../../api/cosplayer/entities/cosplayer-profile.entity';
import { CosplayerCharacterEntity } from '../../api/cosplayer/entities/cosplayer-character.entity';
import { EntityTagEntity } from '../../api/tag/entities/entity-tag.entity';
import { AutoIncrementID } from '../types/common.type';
import { loadDiscoveryInterests } from './discovery';

// Opt in with a local migrated PostgreSQL database. Fixtures only use temp tables.
// This opt-in Jest command runs directly, outside the Turbo task cache.
const databaseTests =
  // eslint-disable-next-line turbo/no-undeclared-env-vars
  process.env.DISCOVERY_DATABASE_TESTS === '1' ? describe : describe.skip;
const id = (value: string) => value as unknown as AutoIncrementID;

databaseTests('Discovery PostgreSQL integration', () => {
  let db: DataSource;
  let runner: QueryRunner;
  let posts: PostService;
  let cosplayers: CosplayerService;
  let source: DataSource;
  beforeAll(async () => {
    if (!['localhost', '127.0.0.1'].includes(process.env.DATABASE_HOST || ''))
      throw new Error('Local database required');
    db = new DataSource({
      type: 'postgres',
      host: process.env.DATABASE_HOST,
      port: Number(process.env.DATABASE_PORT || 5432),
      username: process.env.DATABASE_USERNAME,
      password: process.env.DATABASE_PASSWORD,
      database: process.env.DATABASE_NAME,
      entities: [__dirname + '/../../**/*.entity.ts'],
      namingStrategy: new SnakeNamingStrategy(),
      synchronize: false,
    });
    await db.initialize();
    runner = db.createQueryRunner();
    await runner.connect();
    await runner.startTransaction();
    for (const table of [
      'users',
      'posts',
      'tags',
      'entity_tags',
      'user_follows',
      'post_likes',
      'collections',
      'collection_items',
      'cosplayer_profiles',
      'cosplayer_characters',
      'post_media',
    ]) {
      await runner.query(
        `CREATE TEMP TABLE "${table}" (LIKE public."${table}" INCLUDING DEFAULTS INCLUDING GENERATED) ON COMMIT DROP`,
      );
    }
    await runner.query(
      `ALTER TABLE posts ALTER COLUMN cover_image_url SET DEFAULT '/test.jpg'`,
    );
    await runner.query(
      `INSERT INTO users (id, first_name, last_name, email) SELECT n, 'Creator ' || n, '', n || '@discovery.test' FROM generate_series(1, 6) n`,
    );
    await runner.query(
      `INSERT INTO cosplayer_profiles (id, user_id, slug, display_name) SELECT n, n, 'creator-' || n, 'Creator ' || n FROM generate_series(1, 6) n`,
    );
    await runner.query(`INSERT INTO tags (id, slug, name, normalized_name, unaccented_name, category, status) VALUES
      (10, 'genshin', 'Genshin Impact', 'genshin impact', 'genshin impact', 'copyright', 'active'),
      (11, 'other', 'Other', 'other', 'other', 'copyright', 'active')`);
    await runner.query(`INSERT INTO posts (id, slug, title, author_id, copyright_tag_id, status, is_public, published_at, likes_count) VALUES
      (101, 'followed', 'Followed', 2, 10, 'published', true, NOW(), 10),
      (102, 'new-match', 'New match', 3, 10, 'published', true, NOW(), 10),
      (103, 'other', 'Other', 4, 11, 'published', true, NOW(), 10),
      (104, 'same-creator', 'Same creator', 3, 10, 'published', true, NOW(), 5),
      (105, 'private', 'Private', 5, 10, 'published', false, NOW(), 1000),
      (106, 'draft', 'Draft', 5, 10, 'draft', true, NOW(), 1000),
      (107, 'deleted-author', 'Deleted author', 6, 10, 'published', true, NOW(), 1000),
      (108, 'own-post', 'My own post', 1, 10, 'published', true, NOW(), 1000)`);
    await runner.query(`UPDATE users SET deleted_at = NOW() WHERE id = 6`);
    await runner.query(
      `INSERT INTO user_follows (id, follower_id, following_id) VALUES (1, 1, 2)`,
    );
    await runner.query(
      `INSERT INTO entity_tags (id, entity_type, entity_id, tag_id) VALUES (1, 'post', 101, 10)`,
    );
    await runner.query(
      `INSERT INTO post_likes (id, user_id, post_id) VALUES (1, 1, 101), (2, 1, 105), (3, 1, 106), (4, 1, 107)`,
    );
    await runner.query(
      `INSERT INTO collections (id, user_id, title, slug) VALUES (1, 1, 'Saved', 'saved')`,
    );
    await runner.query(
      `INSERT INTO collection_items (id, collection_id, post_id) VALUES (1, 1, 101)`,
    );
    const repo = <T extends ObjectLiteral>(entity: EntityTarget<T>) =>
      runner.manager.getRepository(entity);
    source = {
      query: runner.query.bind(runner),
      getRepository: runner.manager.getRepository.bind(runner.manager),
    } as unknown as DataSource;
    posts = new PostService(
      source,
      repo(PostEntity),
      repo(PostMediaEntity),
      repo(PostLikeEntity),
      repo(PostCommentEntity),
      repo(PostCommentLikeEntity),
      repo(UserEntity),
      repo(CosplayerProfileEntity),
      repo(EntityTagEntity),
    );
    cosplayers = new CosplayerService(
      source,
      repo(CosplayerProfileEntity),
      repo(CosplayerCharacterEntity),
      repo(UserEntity),
    );
  }, 30000);
  afterAll(async () => {
    if (runner?.isTransactionActive) await runner.rollbackTransaction();
    if (runner) await runner.release();
    if (db?.isInitialized) await db.destroy();
  });
  it('combines likes, saves and follows, with a guest fallback', async () => {
    expect(await loadDiscoveryInterests(source, id('1'))).toEqual([
      { id: '10', name: 'Genshin Impact', weight: 9 },
    ]);
    expect(await loadDiscoveryInterests(source)).toEqual([]);
  });
  it('recommends matching new creators with truthful reasons and excludes self/followed/deleted users', async () => {
    const result = await cosplayers.getSuggested(id('1'), 4);
    expect(result[0].userId).toBe('3');
    expect(result[0].featuredWorks).toBeUndefined();
    expect(result[0].recommendationTag).toBe('Genshin Impact');
    for (const excluded of ['1', '2', '6'])
      expect(result.map((item) => item.userId)).not.toContain(excluded);
    expect(
      result.find((item) => item.userId === '5')?.recommendationTag,
    ).toBeUndefined();
  });
  it('includes at most three ranked public works per creator only when requested', async () => {
    await runner.query('SAVEPOINT featured_works');
    try {
      await runner.query(`INSERT INTO posts (id, slug, title, author_id, status, is_public, likes_count, is_featured_work, published_at) VALUES
        (201, 'work-201', 'Popular one', 3, 'published', true, 500, false, NOW()),
        (202, 'work-202', 'Popular two', 3, 'published', true, 400, false, NOW()),
        (203, 'work-203', 'Popular three', 3, 'published', true, 300, false, NOW()),
        (204, 'work-204', 'Featured work', 3, 'published', true, 1, true, NOW()),
        (205, 'work-205', 'Private work', 3, 'published', false, 9999, true, NOW()),
        (206, 'work-206', 'Draft work', 3, 'draft', true, 9999, true, NOW()),
        (207, 'work-207', 'Deleted work', 3, 'published', true, 9999, true, NOW()),
        (208, 'work-208', 'Missing cover', 3, 'published', true, 9999, true, NOW())`);
      await runner.query('UPDATE posts SET deleted_at = NOW() WHERE id = 207');
      await runner.query(
        "UPDATE posts SET cover_image_url = '' WHERE id = 208",
      );
      const result = await cosplayers.getSuggested(id('1'), 24, true);
      const works = result.find((item) => item.userId === '3')?.featuredWorks;
      expect(works?.map((work) => work.id)).toEqual(['204', '201', '202']);
      expect(works?.[0]).toMatchObject({
        slug: 'work-204',
        title: 'Featured work',
        coverImageUrl: '/test.jpg',
      });
      expect(result.find((item) => item.userId === '5')?.featuredWorks).toEqual(
        [],
      );
      expect(
        result.every((item) => (item.featuredWorks?.length ?? 0) <= 3),
      ).toBe(true);
    } finally {
      await runner.query('ROLLBACK TO SAVEPOINT featured_works');
      await runner.query('RELEASE SAVEPOINT featured_works');
    }
  });
  it('ranks unfamiliar matching creators first and diversifies across pages', async () => {
    const first = await posts.findAll(
      { sort: '-discovery', limit: 2, page: 1 },
      id('1'),
    );
    const second = await posts.findAll(
      { sort: '-discovery', limit: 2, page: 2 },
      id('1'),
    );
    expect(
      [...first.data, ...second.data].map((item) => String(item.id)),
    ).toEqual(['102', '101', '103', '104']);
    expect(first.meta.totalItems).toBe(4);
  });
  it('applies discovery within explicit filters', async () => {
    const result = await posts.findAll(
      { sort: '-discovery', filter: { authorId: '3' }, limit: 1, page: 2 },
      id('1'),
    );
    expect(result.data.map((item) => String(item.id))).toEqual(['104']);
    expect(result.meta.totalItems).toBe(2);
  });
  it('uses popularity without a personalized reason for new users', async () => {
    const result = await cosplayers.getSuggested(id('4'), 4);
    expect(result.every((item) => !item.recommendationTag)).toBe(true);
  });
  it('rejects unsupported post type filters before PostgreSQL executes them', async () => {
    for (const postType of [
      'single',
      'photoset,single',
      ['photoset', 'reel'],
    ]) {
      await expect(
        posts.findAll({ filter: { postType, search: 'Sparkle' } }),
      ).rejects.toBeInstanceOf(BadRequestException);
    }
  });
  it('rejects unsupported category and status filters before PostgreSQL executes them', async () => {
    await expect(
      posts.findAll({ filter: { albumCategory: 'studio' } }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      posts.findAll({ filter: { status: 'moderation_flagged' } }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
  it('searches Works using API post types for guests and signed-in users', async () => {
    await runner.query('SAVEPOINT works_search');
    try {
      await runner.query(`INSERT INTO posts (id, slug, title, author_id, status, is_public, post_type, published_at)
        VALUES (401, 'sparkle-search', 'Sparkle photoshoot', 3, 'published', true, 'photoset', NOW())`);
      for (const userId of [undefined, id('1')]) {
        const result = await posts.findAll(
          {
            filter: {
              search: 'Sparkle',
              postType: 'photoset',
              excludeSelf: 'true',
            },
            search: 'Sparkle',
            limit: 24,
          },
          userId,
        );
        expect(result.data.map((item) => String(item.id))).toEqual(['401']);
      }
      const multi = await posts.findAll({
        filter: { postType: 'photoset,video', search: 'Sparkle' },
      });
      expect(multi.data.map((item) => String(item.id))).toEqual(['401']);
    } finally {
      await runner.query('ROLLBACK TO SAVEPOINT works_search');
      await runner.query('RELEASE SAVEPOINT works_search');
    }
  });
  it('supports guest discovery and preserves ordinary chronological browsing', async () => {
    expect((await posts.findAll({ sort: '-discovery' })).data).toHaveLength(5);
    expect((await posts.findAll({ sort: '-publishedAt' })).data).toHaveLength(
      5,
    );
  });
  it('excludes own posts from discovery and Explore search without hiding them from normal browsing', async () => {
    const discovery = await posts.findAll({ sort: '-discovery' }, id('1'));
    expect(discovery.data.map((item) => String(item.id))).not.toContain('108');
    const search = await posts.findAll(
      { filter: { excludeSelf: 'true', search: 'My own post' } },
      id('1'),
    );
    expect(search.data).toHaveLength(0);
    const own = await posts.findAll({ filter: { authorId: '1' } }, id('1'));
    expect(own.data.map((item) => String(item.id))).toEqual(['108']);
  });
  it('excludes own profile before pagination in Explore directory and search', async () => {
    const directory = await cosplayers.findAll(
      { filter: { excludeSelf: 'true' } },
      id('1'),
    );
    expect(directory.data.map((item) => String(item.userId))).not.toContain(
      '1',
    );
    expect(directory.meta.totalItems).toBe(4);
    const search = await cosplayers.findAll(
      { filter: { excludeSelf: 'true', search: 'Creator 1' } },
      id('1'),
    );
    expect(search.data).toHaveLength(0);
    const guest = await cosplayers.findAll({
      filter: { excludeSelf: 'true', search: 'Creator 1' },
    });
    expect(guest.data.map((item) => String(item.userId))).toEqual(['1']);
  });
});
