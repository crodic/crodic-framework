import {
  discoveryAffinity,
  loadDiscoveryInterests,
  postMatchesInterest,
} from '../../../common/discovery/discovery';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { Brackets, DataSource, ILike, In, IsNull, Repository } from 'typeorm';
import { EmailQueueService } from '../../../background/queues/email-queue/email-queue.service';
import { EEmailLogSource } from '../../../common/constants/entity.enum';
import { Paginated } from '../../../common/dto/offset-pagination/paginated.dto';
import {
  AllowedFilter,
  AllowedSort,
  QueryBuilder,
  QueryParams,
} from '../../../common/query-builder';
import { AutoIncrementID } from '../../../common/types/common.type';
import { slugifyAscii } from '../../../common/utils/slug.util';
import { AllConfigType } from '../../../config/config.type';
import { RedisService } from '../../../redis/redis.service';
import { AdminUserEntity } from '../../admin-user/entities/admin-user.entity';
import { CharacterService } from '../../character/services/character.service';
import { CollectionItemEntity } from '../../collection/entities/collection-item.entity';
import {
  COSPLAYER_EXP_ACTION,
  COSPLAYER_EXP_DAILY_CAPS,
  COSPLAYER_EXP_POINTS,
} from '../../cosplayer/constants/cosplayer-level.constant';
import { CosplayerCharacterEntity } from '../../cosplayer/entities/cosplayer-character.entity';
import { CosplayerProfileEntity } from '../../cosplayer/entities/cosplayer-profile.entity';
import { CosplayerLevelService } from '../../cosplayer/services/cosplayer-level.service';
import {
  ENotificationCategory,
  ENotificationType,
} from '../../notification/constants/notification.constant';
import { NotificationEntity } from '../../notification/entities/notification.entity';
import { SeriesService } from '../../series/services/series.service';
import { SettingKeys } from '../../settings/enums/setting-keys';
import { SettingsService } from '../../settings/settings.service';
import {
  ETagCategory,
  ETaggableEntityType,
} from '../../tag/constants/tag.constant';
import { EntityTagEntity } from '../../tag/entities/entity-tag.entity';
import { EntityTaggingService } from '../../tag/services/entity-tagging.service';
import { TagService } from '../../tag/services/tag.service';
import { UserEntity } from '../../user/entities/user.entity';
import {
  EAlbumCategory,
  EMediaType,
  EPostStatus,
  EPostType,
} from '../constants/post.constant';
import {
  CreatePostCommentReqDto,
  CreatePostReqDto,
  UpdatePostReqDto,
} from '../dto/post-req.dto';
import {
  PostCommentResDto,
  PostDetailResDto,
  PostMediaResDto,
  PostSummaryResDto,
} from '../dto/post-res.dto';
import { PostCharacterEntity } from '../entities/post-character.entity';
import { PostCommentLikeEntity } from '../entities/post-comment-like.entity';
import { PostCommentEntity } from '../entities/post-comment.entity';
import { PostLikeEntity } from '../entities/post-like.entity';
import { PostMediaEntity } from '../entities/post-media.entity';
import { PostEntity } from '../entities/post.entity';
import { PostPolicy } from '../post.policy';

@Injectable()
export class PostService {
  private readonly logger = new Logger(PostService.name);
  private readonly localViewFallback = new Map<string, number>();

  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
    @InjectRepository(PostEntity)
    private readonly postRepo: Repository<PostEntity>,
    @InjectRepository(PostMediaEntity)
    private readonly mediaRepo: Repository<PostMediaEntity>,
    @InjectRepository(PostLikeEntity)
    private readonly likeRepo: Repository<PostLikeEntity>,
    @InjectRepository(PostCommentEntity)
    private readonly commentRepo: Repository<PostCommentEntity>,
    @InjectRepository(PostCommentLikeEntity)
    private readonly commentLikeRepo: Repository<PostCommentLikeEntity>,
    @InjectRepository(UserEntity)
    private readonly userRepo: Repository<UserEntity>,
    @InjectRepository(CosplayerProfileEntity)
    private readonly profileRepo: Repository<CosplayerProfileEntity>,
    @InjectRepository(EntityTagEntity)
    private readonly entityTagRepo: Repository<EntityTagEntity>,
    @Optional()
    @InjectRepository(NotificationEntity)
    private readonly notificationRepo?: Repository<NotificationEntity>,
    @Optional()
    @InjectRepository(AdminUserEntity)
    private readonly adminUserRepo?: Repository<AdminUserEntity>,
    @Optional()
    private readonly entityTaggingService?: EntityTaggingService,
    @Optional()
    private readonly settingsService?: SettingsService,
    @Optional()
    private readonly emailQueueService?: EmailQueueService,
    @Optional()
    private readonly configService?: ConfigService<AllConfigType>,
    @Optional()
    private readonly redisService?: RedisService,
    @Optional()
    private readonly tagService?: TagService,
    @Optional()
    private readonly seriesService?: SeriesService,
    @Optional()
    private readonly characterService?: CharacterService,
    @Optional()
    private readonly cosplayerLevelService?: CosplayerLevelService,
  ) {}

  private enumFilter(
    name: 'postType' | 'albumCategory' | 'status',
    allowed: readonly string[],
  ): AllowedFilter<PostEntity> {
    return AllowedFilter.callback<PostEntity>(
      name,
      (qb, value, _property, alias) => {
        const values: unknown[] = Array.isArray(value) ? value : [value];
        if (values.length === 0) return;
        if (
          values.some(
            (item) =>
              typeof item !== 'string' || !allowed.includes(item as string),
          )
        ) {
          throw new BadRequestException(
            `filter[${name}] must contain only: ${allowed.join(', ')}`,
          );
        }
        qb.andWhere(`${alias}.${name} IN (:...${name}Values)`, {
          [`${name}Values`]: values,
        });
      },
    );
  }

  /**
   * Browse published posts and studio albums with QueryBuilder support.
   */
  async findAll(
    query: QueryParams,
    currentUserId?: AutoIncrementID,
  ): Promise<Paginated<PostSummaryResDto>> {
    const baseQb = this.postRepo
      .createQueryBuilder('post')
      .innerJoinAndSelect('post.author', 'author', 'author.deletedAt IS NULL')
      .where('post.deletedAt IS NULL')
      .andWhere('post.isPublic = true')
      .andWhere('post.status = :publishedStatus', {
        publishedStatus: EPostStatus.PUBLISHED,
      });

    const discoveryRequested = String(query.sort || '')
      .split(',')
      .some((sort) => sort.replace(/^-/, '') === 'discovery');
    if (discoveryRequested && currentUserId) {
      baseQb.andWhere('post.authorId != :discoveryUserId', {
        discoveryUserId: currentUserId,
      });
    }
    const interests = discoveryRequested
      ? await loadDiscoveryInterests(this.dataSource, currentUserId)
      : [];

    const paginated = await QueryBuilder.for(baseQb, query)
      .allowedFilters([
        AllowedFilter.callback('excludeSelf', (qb, value) => {
          if (currentUserId && ['true', '1'].includes(String(value))) {
            qb.andWhere('post.authorId != :excludeSelfUserId', {
              excludeSelfUserId: currentUserId,
            });
          }
        }),
        this.enumFilter('postType', Object.values(EPostType)),
        this.enumFilter('albumCategory', Object.values(EAlbumCategory)),
        AllowedFilter.exact('authorId'),
        AllowedFilter.exact('isPublic'),
        this.enumFilter('status', Object.values(EPostStatus)),
        AllowedFilter.exact('isFeaturedWork'),
        AllowedFilter.callback('hasCharacterOrSeries', (qb, value) => {
          const enabled = Array.isArray(value) ? value[0] : value;
          if (String(enabled) !== 'true' && String(enabled) !== '1') return;
          qb.andWhere(
            new Brackets((b) => {
              b.where('post.seriesId IS NOT NULL')
                .orWhere('post.primaryCharacterId IS NOT NULL')
                .orWhere('post.characterTagId IS NOT NULL')
                .orWhere('post.copyrightTagId IS NOT NULL')
                .orWhere("NULLIF(TRIM(post.characterName), '') IS NOT NULL")
                .orWhere("NULLIF(TRIM(post.fandomName), '') IS NOT NULL")
                .orWhere(
                  'EXISTS (SELECT 1 FROM post_characters pc WHERE pc.post_id = post.id)',
                );
            }),
          );
        }),
        AllowedFilter.exact('seriesId'),
        AllowedFilter.exact('primaryCharacterId'),
        AllowedFilter.callback('characterId', (qb, value) => {
          const cId = Array.isArray(value) ? value[0] : value;
          if (!cId) return;
          qb.andWhere(
            new Brackets((b) => {
              b.where('post.primaryCharacterId = :cFilterId', {
                cFilterId: cId,
              }).orWhere(
                `EXISTS (
                  SELECT 1 FROM post_characters pc
                  WHERE pc.post_id = post.id
                    AND pc.character_id = :cFilterId
                )`,
                { cFilterId: cId },
              );
            }),
          );
        }),
        AllowedFilter.exact('copyrightTagId'),
        AllowedFilter.exact('characterTagId'),
        AllowedFilter.callback('tagId', (qb, value) => {
          const tId = Array.isArray(value) ? value[0] : value;
          if (!tId) return;
          qb.andWhere(
            new Brackets((b) => {
              b.where('post.copyrightTagId = :tFilterId', { tFilterId: tId })
                .orWhere('post.characterTagId = :tFilterId', { tFilterId: tId })
                .orWhere(
                  `EXISTS (
                    SELECT 1 FROM entity_tags et
                    WHERE et.entity_id = post.id
                      AND et.entity_type = 'post'
                      AND et.tag_id = :tFilterId
                  )`,
                  { tFilterId: tId },
                );
            }),
          );
        }),
        AllowedFilter.partial('title'),
        AllowedFilter.partial('characterName'),
        AllowedFilter.partial('fandomName'),
        AllowedFilter.callback('search', (qb, value) => {
          const term = Array.isArray(value) ? String(value[0]) : String(value);
          const normalized = term.trim().toLowerCase();
          if (!normalized) return;
          qb.andWhere(
            new Brackets((b) => {
              b.where('LOWER(post.title) LIKE :sTerm', {
                sTerm: `%${normalized}%`,
              })
                .orWhere('LOWER(post.caption) LIKE :sTerm', {
                  sTerm: `%${normalized}%`,
                })
                .orWhere('LOWER(post.characterName) LIKE :sTerm', {
                  sTerm: `%${normalized}%`,
                })
                .orWhere('LOWER(post.fandomName) LIKE :sTerm', {
                  sTerm: `%${normalized}%`,
                })
                .orWhere(
                  `EXISTS (
                    SELECT 1 FROM entity_tags et
                    INNER JOIN tags t ON t.id = et.tag_id
                    WHERE et.entity_id = post.id
                      AND et.entity_type = 'post'
                      AND (
                        LOWER(t.name) LIKE :sTerm
                        OR LOWER(t.slug) LIKE :sTerm
                        OR EXISTS (
                          SELECT 1 FROM tag_aliases ta
                          WHERE ta.tag_id = t.id
                            AND LOWER(ta.alias_name) LIKE :sTerm
                        )
                        OR EXISTS (
                          SELECT 1 FROM tag_translations tt
                          WHERE tt.tag_id = t.id
                            AND LOWER(tt.translated_name) LIKE :sTerm
                        )
                      )
                  )`,
                  { sTerm: `%${normalized}%` },
                )
                .orWhere(
                  `EXISTS (
                    SELECT 1 FROM tags t
                    WHERE (t.id = post.copyright_tag_id OR t.id = post.character_tag_id)
                      AND (
                        LOWER(t.name) LIKE :sTerm
                        OR LOWER(t.slug) LIKE :sTerm
                        OR EXISTS (
                          SELECT 1 FROM tag_aliases ta
                          WHERE ta.tag_id = t.id
                            AND LOWER(ta.alias_name) LIKE :sTerm
                        )
                        OR EXISTS (
                          SELECT 1 FROM tag_translations tt
                          WHERE tt.tag_id = t.id
                            AND LOWER(tt.translated_name) LIKE :sTerm
                        )
                      )
                  )`,
                  { sTerm: `%${normalized}%` },
                );
            }),
          );
        }),
      ])
      .allowedSorts([
        AllowedSort.callback('discovery', (qb) => {
          const affinity = discoveryAffinity(interests, (parameter) =>
            postMatchesInterest('post', parameter),
          );
          const novelty = currentUserId
            ? `CASE WHEN EXISTS (
                SELECT 1 FROM user_follows f WHERE f.follower_id = :discoveryUserId
                  AND f.following_id = post.author_id) THEN 0.35 ELSE 1 END`
            : '1';
          const score = `(${novelty} * (1 + ${affinity.score}) *
            (1 + LN(1 + GREATEST(0, post.likes_count) * 3
              + GREATEST(0, post.comments_count) * 5 + GREATEST(0, post.views_count) * 0.05
              + GREATEST(0, post.trending_score))) /
            POWER(1 + GREATEST(0, EXTRACT(EPOCH FROM (CURRENT_TIMESTAMP -
              COALESCE(post.published_at, post.created_at))) / 86400) / 7, 1.2))`;
          qb.setParameters({
            ...affinity.parameters,
            discoveryUserId: currentUserId,
          });
          // Keep author ranks stable when TypeORM fetches a page's IDs in a second query.
          const ranked = qb
            .clone()
            .select('post.id', 'post_id')
            .addSelect(
              `ROW_NUMBER() OVER (PARTITION BY post.author_id
              ORDER BY ${score} DESC, post.id DESC)`,
              'author_rank',
            );
          qb.addCommonTableExpression(ranked, 'discovery_ranked')
            .addSelect(score, 'discovery_score')
            .addSelect(
              `(SELECT author_rank FROM discovery_ranked WHERE post_id = post.id)`,
              'discovery_author_rank',
            )
            .orderBy('discovery_author_rank', 'ASC')
            .addOrderBy('discovery_score', 'DESC')
            .addOrderBy('post.id', 'DESC');
        }),
        'publishedAt',
        'trendingScore',
        'likesCount',
        'viewsCount',
        'commentsCount',
        'createdAt',
      ])
      .defaultSort('-publishedAt')
      .paginate();

    const postIds = paginated.data.map((p) => p.id);
    let likedPostIds = new Set<string>();
    let savedPostIds = new Set<string>();

    if (currentUserId && postIds.length > 0) {
      const [likes, savedItems] = await Promise.all([
        this.likeRepo.find({
          where: { userId: currentUserId, postId: In(postIds) },
        }),
        this.dataSource
          .getRepository(CollectionItemEntity)
          .createQueryBuilder('item')
          .innerJoin('item.collection', 'col')
          .where('col.userId = :userId', { userId: currentUserId })
          .andWhere('item.postId IN (:...postIds)', { postIds })
          .select(['item.postId AS "postId"'])
          .getRawMany(),
      ]);
      likedPostIds = new Set(likes.map((l) => String(l.postId)));
      savedPostIds = new Set(savedItems.map((s) => String(s.postId)));
    }

    const authorIds = Array.from(
      new Set(paginated.data.map((p) => p.authorId)),
    );
    const [profileMap, mediaByPostId, tagsByPostId] = await Promise.all([
      this.loadProfileMap(authorIds),
      this.loadMediaPreviewsByPostIds(postIds),
      this.loadTagsByPostIds(postIds),
    ]);

    const mapped = paginated.data.map((post) => {
      const profile = profileMap.get(String(post.authorId));
      const mediaSummary = mediaByPostId.get(String(post.id));
      const tags = tagsByPostId.get(String(post.id));
      return this.toSummaryDto(
        post,
        profile,
        likedPostIds.has(String(post.id)),
        mediaSummary?.previews,
        savedPostIds.has(String(post.id)),
        tags,
        mediaSummary?.videoUrl,
      );
    });

    return new Paginated(
      await this.attachAuthorFrameVisuals(mapped),
      paginated.meta,
      paginated.links,
    );
  }

  /**
   * Get personalized following feed for current user.
   * Returns posts from creators that current user follows, plus user's own posts.
   */
  async getFeed(
    currentUserId: AutoIncrementID,
    query: QueryParams,
  ): Promise<Paginated<PostSummaryResDto>> {
    const baseQb = this.postRepo
      .createQueryBuilder('post')
      .innerJoinAndSelect('post.author', 'author', 'author.deletedAt IS NULL')
      .where('post.deletedAt IS NULL')
      .andWhere('post.status = :publishedStatus', {
        publishedStatus: EPostStatus.PUBLISHED,
      })
      .andWhere(
        new Brackets((b) => {
          b.where('post.isPublic = true').orWhere(
            'post.authorId = :currentUserId',
            { currentUserId },
          );
        }),
      )
      .andWhere(
        new Brackets((b) => {
          b.where('post.authorId = :currentUserId', { currentUserId }).orWhere(
            'EXISTS (SELECT 1 FROM user_follows uf WHERE uf.follower_id = :currentUserId AND uf.following_id = post.author_id)',
            { currentUserId },
          );
        }),
      );

    const paginated = await QueryBuilder.for(baseQb, query)
      .allowedFilters([
        this.enumFilter('postType', Object.values(EPostType)),
        this.enumFilter('albumCategory', Object.values(EAlbumCategory)),
        AllowedFilter.exact('authorId'),
        AllowedFilter.exact('isFeaturedWork'),
        AllowedFilter.partial('title'),
        AllowedFilter.partial('characterName'),
        AllowedFilter.partial('fandomName'),
      ])
      .allowedSorts([
        'publishedAt',
        'trendingScore',
        'likesCount',
        'viewsCount',
        'commentsCount',
        'createdAt',
      ])
      .defaultSort('-publishedAt')
      .paginate();

    const postIds = paginated.data.map((p) => p.id);
    let likedPostIds = new Set<string>();
    let savedPostIds = new Set<string>();

    if (currentUserId && postIds.length > 0) {
      const [likes, savedItems] = await Promise.all([
        this.likeRepo.find({
          where: { userId: currentUserId, postId: In(postIds) },
        }),
        this.dataSource
          .getRepository(CollectionItemEntity)
          .createQueryBuilder('item')
          .innerJoin('item.collection', 'col')
          .where('col.userId = :userId', { userId: currentUserId })
          .andWhere('item.postId IN (:...postIds)', { postIds })
          .select(['item.postId AS "postId"'])
          .getRawMany(),
      ]);
      likedPostIds = new Set(likes.map((l) => String(l.postId)));
      savedPostIds = new Set(savedItems.map((s) => String(s.postId)));
    }

    const authorIds = Array.from(
      new Set(paginated.data.map((p) => p.authorId)),
    );
    const [profileMap, mediaByPostId, tagsByPostId] = await Promise.all([
      this.loadProfileMap(authorIds),
      this.loadMediaPreviewsByPostIds(postIds),
      this.loadTagsByPostIds(postIds),
    ]);

    const mapped = paginated.data.map((post) => {
      const profile = profileMap.get(String(post.authorId));
      const mediaSummary = mediaByPostId.get(String(post.id));
      const tags = tagsByPostId.get(String(post.id));
      return this.toSummaryDto(
        post,
        profile,
        likedPostIds.has(String(post.id)),
        mediaSummary?.previews,
        savedPostIds.has(String(post.id)),
        tags,
        mediaSummary?.videoUrl,
      );
    });

    return new Paginated(
      await this.attachAuthorFrameVisuals(mapped),
      paginated.meta,
      paginated.links,
    );
  }

  /**
   * Get posts liked by the current user.
   */
  async getLikedPosts(
    currentUserId: AutoIncrementID,
    query: QueryParams,
  ): Promise<Paginated<PostSummaryResDto>> {
    const baseQb = this.postRepo
      .createQueryBuilder('post')
      .innerJoinAndSelect('post.author', 'author', 'author.deletedAt IS NULL')
      .innerJoin(
        PostLikeEntity,
        'pl',
        'pl.postId = post.id AND pl.userId = :currentUserId',
        { currentUserId },
      )
      .where('post.deletedAt IS NULL')
      .andWhere('post.status = :publishedStatus', {
        publishedStatus: EPostStatus.PUBLISHED,
      });

    const paginated = await QueryBuilder.for(baseQb, query)
      .allowedSorts(['publishedAt', 'likesCount', 'createdAt'])
      .defaultSort('-publishedAt')
      .paginate();

    const mapped = await this.mapPostsToSummaries(
      paginated.data,
      currentUserId,
      true,
    );
    return new Paginated(mapped, paginated.meta, paginated.links);
  }

  private async shouldCountPostView(
    postId: AutoIncrementID,
    viewerKey?: string | null,
    ttlSeconds = 1800,
  ): Promise<boolean> {
    const cleanViewer = (viewerKey || 'anon').trim();
    const cacheKey = `post:view:${postId}:${cleanViewer}`;
    const now = Date.now();

    if (this.redisService) {
      try {
        const result = await this.redisService
          .getClient()
          .set(cacheKey, '1', 'EX', ttlSeconds, 'NX');
        return result === 'OK';
      } catch {
        // Fallback to in-memory map
      }
    }

    const expiresAt = this.localViewFallback.get(cacheKey);
    if (expiresAt && expiresAt > now) {
      return false;
    }
    if (this.localViewFallback.size > 5000) {
      this.localViewFallback.clear();
    }
    this.localViewFallback.set(cacheKey, now + ttlSeconds * 1000);
    return true;
  }

  /**
   * Find post detail by slug or numeric ID fallback.
   */
  async findBySlug(
    slugOrId: string,
    currentUserId?: AutoIncrementID,
    incrementView = true,
    viewerKey?: string | null,
  ): Promise<PostDetailResDto> {
    let post = await this.postRepo.findOne({
      where: { slug: slugOrId },
      relations: ['author'],
    });

    if (!post) {
      const raw = String(slugOrId || '').trim();
      let decoded = raw;
      try {
        decoded = decodeURIComponent(raw).trim();
      } catch {
        // ignore
      }
      const hyphenated = decoded.replace(/\s+/g, '-').toLowerCase();
      const spaced = decoded.replace(/-/g, ' ');
      const alternateSlugs = Array.from(
        new Set([decoded, hyphenated, spaced]),
      ).filter((s) => s && s !== slugOrId);

      if (alternateSlugs.length > 0) {
        post = await this.postRepo.findOne({
          where: alternateSlugs.map((slug) => ({ slug })),
          relations: ['author'],
        });
      }
    }

    if (!post && /^\d+$/.test(String(slugOrId))) {
      post = await this.postRepo.findOne({
        where: { id: slugOrId as unknown as AutoIncrementID },
        relations: ['author'],
      });
    }

    if (
      !post ||
      post.deletedAt ||
      post.author === null ||
      post.author?.deletedAt
    ) {
      throw new NotFoundException(`Post "${slugOrId}" not found`);
    }

    PostPolicy.assertReadable(post, currentUserId);

    if (incrementView) {
      const resolvedViewerKey =
        viewerKey || (currentUserId ? `u:${currentUserId}` : null);
      const shouldIncrement = await this.shouldCountPostView(
        post.id,
        resolvedViewerKey,
      );
      if (shouldIncrement) {
        this.postRepo
          .increment({ id: post.id }, 'viewsCount', 1)
          .catch(() => undefined);
        post.viewsCount = Number(post.viewsCount || 0) + 1;
      }
    }

    const [mediaList, profile, likeRecord, savedItem, tagsByPostId] =
      await Promise.all([
        this.mediaRepo.find({
          where: { postId: post.id },
          order: { sortOrder: 'ASC', id: 'ASC' },
        }),
        this.profileRepo.findOne({ where: { userId: post.authorId } }),
        currentUserId
          ? this.likeRepo.findOne({
              where: { userId: currentUserId, postId: post.id },
            })
          : null,
        currentUserId
          ? this.dataSource
              .getRepository(CollectionItemEntity)
              .createQueryBuilder('item')
              .innerJoin('item.collection', 'col')
              .where('col.userId = :userId', { userId: currentUserId })
              .andWhere('item.postId = :postId', { postId: post.id })
              .getOne()
          : null,
        this.loadTagsByPostIds([post.id]),
      ]);

    const [enriched] = await this.attachAuthorFrameVisuals([
      this.toDetailDto(
        post,
        mediaList,
        profile,
        Boolean(likeRecord),
        Boolean(savedItem),
        tagsByPostId.get(String(post.id)),
      ),
    ]);
    return enriched;
  }

  private async generateUniqueSlug(dto: CreatePostReqDto): Promise<string> {
    let baseSlug = slugifyAscii(dto.title, 150);
    if (!baseSlug) {
      baseSlug =
        slugifyAscii(dto.characterName || dto.fandomName || '', 150) ||
        'cosplay-post';
    }

    for (let attempt = 0; attempt < 5; attempt++) {
      const shortHash = Math.random().toString(36).slice(2, 8).padEnd(6, '0');
      const candidate = `${baseSlug}-${shortHash}`;
      const existingCount = await this.postRepo.count({
        where: { slug: candidate },
      });
      if (existingCount === 0) {
        return candidate;
      }
    }

    return `${baseSlug}-${Date.now().toString(36)}`;
  }

  /**
   * Validate post text against prohibited keywords defined in Kosume settings.
   */
  private async validateBannedKeywords(
    textFields: (string | undefined | null)[],
  ): Promise<void> {
    if (!this.settingsService) return;
    try {
      const kosumeSetting = await this.settingsService.get<any>(
        SettingKeys.KOSUME,
      );
      const bannedKeywordsRaw: string = kosumeSetting?.banned_keywords;
      if (!bannedKeywordsRaw || typeof bannedKeywordsRaw !== 'string') return;

      const keywords = bannedKeywordsRaw
        .split(/[,;\n]/)
        .map((k) => k.trim().toLowerCase())
        .filter((k) => k.length > 0);

      if (keywords.length === 0) return;

      const combinedText = textFields
        .filter((t): t is string => !!t)
        .join(' ')
        .toLowerCase();

      for (const keyword of keywords) {
        if (combinedText.includes(keyword)) {
          throw new BadRequestException(
            `Bài đăng chứa từ khóa không phù hợp: "${keyword}". Vui lòng chỉnh sửa trước khi đăng.`,
          );
        }
      }
    } catch (err) {
      if (err instanceof BadRequestException) {
        throw err;
      }
    }
  }

  /**
   * Create post / studio album.
   */
  async create(
    authorId: AutoIncrementID,
    dto: CreatePostReqDto,
  ): Promise<PostDetailResDto> {
    await this.validateBannedKeywords([
      dto.title,
      dto.caption,
      dto.characterName,
      dto.fandomName,
      ...(dto.tags || []),
      ...(dto.media || []).map((m) => m.caption),
    ]);

    let initialStatus = dto.status ?? EPostStatus.PUBLISHED;
    let isPublic = dto.isPublic ?? true;

    if (this.settingsService) {
      try {
        const kosumeSetting = await this.settingsService.get<any>(
          SettingKeys.KOSUME,
        );
        if (kosumeSetting?.auto_approve_posts === false) {
          if (initialStatus === EPostStatus.PUBLISHED) {
            initialStatus = EPostStatus.HIDDEN;
            isPublic = false;
          }
        }
      } catch {
        // Fallback gracefully
      }
    }

    const slugCandidate = await this.generateUniqueSlug(dto);

    const result = await this.dataSource.transaction(async (em) => {
      const post = em.create(PostEntity, {
        authorId,
        slug: slugCandidate,
        title: dto.title,
        caption: dto.caption ?? null,
        postType: dto.postType,
        albumCategory: dto.albumCategory,
        characterName: dto.characterName ?? null,
        fandomName: dto.fandomName ?? null,
        cosplayerCharacterId: dto.cosplayerCharacterId ?? null,
        characterTagId: dto.characterTagId ?? null,
        copyrightTagId: dto.copyrightTagId ?? null,
        coverImageUrl: dto.coverImageUrl,
        collaborators: dto.collaborators || [],
        isPublic,
        enableWatermark: dto.enableWatermark ?? false,
        status: initialStatus,
        photosCount: dto.media?.length || 1,
        likesCount: 0,
        commentsCount: 0,
        savesCount: 0,
        sharesCount: 0,
        viewsCount: 0,
        trendingScore: 0,
      });

      const savedPost = await em.save(PostEntity, post);

      const mediaEntities = (dto.media || []).map((m, idx) =>
        em.create(PostMediaEntity, {
          postId: savedPost.id,
          url: m.mediaUrl,
          mediaType: m.mediaType,
          fileId: m.fileId ?? null,
          width: m.width ?? null,
          height: m.height ?? null,
          sortOrder: m.sortOrder ?? idx,
          isCover: m.isCover ?? idx === 0,
          altText: m.caption ?? null,
        }),
      );

      const savedMedia =
        mediaEntities.length > 0
          ? await em.save(PostMediaEntity, mediaEntities)
          : [];

      // Increment author's albumsCount atomically
      await em.increment(
        CosplayerProfileEntity,
        { userId: authorId },
        'albumsCount',
        1,
      );

      // Resolve canonical Series & Characters (Option A + 2a multi-character support)
      let resolvedSeriesId = dto.seriesId ?? null;
      if (!resolvedSeriesId && dto.fandomName?.trim() && this.seriesService) {
        try {
          const resolvedSeries = await this.seriesService.resolveOrCreateSeries(
            dto.fandomName.trim(),
            em,
          );
          resolvedSeriesId = resolvedSeries?.id ?? null;
        } catch {
          // Non-blocking fallback
        }
      }

      const resolvedCharacterIds: AutoIncrementID[] = Array.isArray(
        dto.characterIds,
      )
        ? (Array.from(
            new Set(dto.characterIds.map(String)),
          ) as AutoIncrementID[])
        : [];
      let resolvedPrimaryCharacterId: AutoIncrementID | null =
        dto.primaryCharacterId ?? resolvedCharacterIds[0] ?? null;

      if (
        !resolvedPrimaryCharacterId &&
        dto.characterName?.trim() &&
        this.characterService
      ) {
        try {
          const resolvedChar =
            await this.characterService.resolveOrCreateCharacter(
              dto.characterName.trim(),
              resolvedSeriesId,
              dto.coverImageUrl || savedMedia[0]?.url || null,
              em,
            );
          if (resolvedChar) {
            resolvedPrimaryCharacterId = resolvedChar.id;
            if (!resolvedSeriesId && resolvedChar.seriesId) {
              resolvedSeriesId = resolvedChar.seriesId;
            }
          }
        } catch {
          // Non-blocking fallback
        }
      }

      if (
        resolvedPrimaryCharacterId &&
        !resolvedCharacterIds.some(
          (cid) => String(cid) === String(resolvedPrimaryCharacterId),
        )
      ) {
        resolvedCharacterIds.unshift(resolvedPrimaryCharacterId);
      }

      if (resolvedCharacterIds.length > 0) {
        const pcEntities = resolvedCharacterIds.map((cid, idx) =>
          em.create(PostCharacterEntity, {
            postId: savedPost.id,
            characterId: cid,
            isPrimary:
              String(cid) === String(resolvedPrimaryCharacterId ?? '') ||
              idx === 0,
            sortOrder: idx,
          }),
        );
        await em.save(PostCharacterEntity, pcEntities);
      }

      // Auto-resolve legacy Character & Series (Copyright) tags if missing
      let resolvedCharacterTagId = dto.characterTagId ?? null;
      let resolvedCopyrightTagId = dto.copyrightTagId ?? null;

      if (this.tagService) {
        if (
          !resolvedCopyrightTagId &&
          dto.fandomName &&
          dto.fandomName.trim()
        ) {
          const cleanFandom = dto.fandomName.trim();
          if (cleanFandom.toLowerCase() !== 'original') {
            try {
              const fandomTag =
                await this.tagService.resolveOrCreateCanonicalTag(
                  cleanFandom,
                  { userId: authorId },
                  em,
                  ETagCategory.COPYRIGHT,
                );
              resolvedCopyrightTagId = fandomTag.id;
            } catch {
              // Non-blocking fallback
            }
          }
        }

        if (
          !resolvedCharacterTagId &&
          dto.characterName &&
          dto.characterName.trim()
        ) {
          try {
            const charTag = await this.tagService.resolveOrCreateCanonicalTag(
              dto.characterName.trim(),
              { userId: authorId },
              em,
              ETagCategory.CHARACTER,
            );
            resolvedCharacterTagId = charTag.id;
          } catch {
            // Non-blocking fallback
          }
        }
      }

      // Auto-upsert into CosplayerCharacterEntity if characterName or primaryCharacterId is provided
      if (
        (dto.characterName && dto.characterName.trim()) ||
        resolvedPrimaryCharacterId
      ) {
        const cleanCharName = (dto.characterName || 'Character').trim();
        const cleanSeriesName = (dto.fandomName || 'Original').trim();
        const addedPhotosCount = savedMedia.length || dto.media?.length || 1;

        let character = resolvedPrimaryCharacterId
          ? await em.findOne(CosplayerCharacterEntity, {
              where: {
                userId: authorId,
                characterId: resolvedPrimaryCharacterId,
              },
            })
          : null;

        if (!character) {
          character = await em.findOne(CosplayerCharacterEntity, {
            where: {
              userId: authorId,
              characterName: ILike(cleanCharName),
              seriesName: ILike(cleanSeriesName),
            },
          });
        }

        if (character) {
          character.albumsCount = (character.albumsCount || 0) + 1;
          character.photosCount =
            (character.photosCount || 0) + addedPhotosCount;
          if (!character.characterId && resolvedPrimaryCharacterId) {
            character.characterId = resolvedPrimaryCharacterId;
          }
          if (!character.coverImageUrl && dto.coverImageUrl) {
            character.coverImageUrl = dto.coverImageUrl;
          }
          if (!character.characterTagId && resolvedCharacterTagId) {
            character.characterTagId = resolvedCharacterTagId;
          }
          if (!character.copyrightTagId && resolvedCopyrightTagId) {
            character.copyrightTagId = resolvedCopyrightTagId;
          }
          await em.save(CosplayerCharacterEntity, character);
        } else {
          character = em.create(CosplayerCharacterEntity, {
            userId: authorId,
            characterId: resolvedPrimaryCharacterId,
            characterName: cleanCharName,
            seriesName: cleanSeriesName,
            coverImageUrl: dto.coverImageUrl || savedMedia[0]?.url || '',
            albumsCount: 1,
            photosCount: addedPhotosCount,
            characterTagId: resolvedCharacterTagId,
            copyrightTagId: resolvedCopyrightTagId,
            sortOrder: 0,
          });
          character = await em.save(CosplayerCharacterEntity, character);

          // Increment author's charactersCount atomically on CosplayerProfileEntity
          await em.increment(
            CosplayerProfileEntity,
            { userId: authorId },
            'charactersCount',
            1,
          );
        }

        savedPost.cosplayerCharacterId = character.id;
      }

      if (
        resolvedSeriesId !== savedPost.seriesId ||
        resolvedPrimaryCharacterId !== savedPost.primaryCharacterId ||
        resolvedCharacterTagId !== savedPost.characterTagId ||
        resolvedCopyrightTagId !== savedPost.copyrightTagId ||
        savedPost.cosplayerCharacterId
      ) {
        savedPost.seriesId = resolvedSeriesId;
        savedPost.primaryCharacterId = resolvedPrimaryCharacterId;
        savedPost.characterTagId = resolvedCharacterTagId;
        savedPost.copyrightTagId = resolvedCopyrightTagId;
        await em.save(PostEntity, savedPost);
      }

      if (this.seriesService && resolvedSeriesId) {
        await this.seriesService.reconcileCounts(resolvedSeriesId, em);
      }
      if (this.characterService && resolvedCharacterIds.length > 0) {
        for (const cid of resolvedCharacterIds) {
          await this.characterService.reconcileCounts(cid, em);
        }
      }

      // Sync tags with Tag Management system
      if (dto.tags && dto.tags.length > 0 && this.entityTaggingService) {
        await this.entityTaggingService.syncAuthorTagsInTransaction(
          em,
          ETaggableEntityType.POST,
          savedPost.id,
          { tagNames: dto.tags, ownerUserId: authorId },
          { userId: authorId },
        );
      }

      if (
        this.cosplayerLevelService &&
        savedPost.status === EPostStatus.PUBLISHED &&
        savedPost.isPublic &&
        (savedMedia.length >= 3 || savedPost.postType === EPostType.VIDEO)
      ) {
        await this.cosplayerLevelService.awardExp(
          {
            userId: authorId,
            action: COSPLAYER_EXP_ACTION.POST_PUBLISH,
            points: COSPLAYER_EXP_POINTS.POST_PUBLISH,
            idempotencyKey: `post_publish:${savedPost.id}`,
            referenceId: String(savedPost.id),
            dailyCapCount: COSPLAYER_EXP_DAILY_CAPS.POST_PUBLISH_MAX_COUNT,
          },
          em,
        );
      }

      const profile = await em.findOne(CosplayerProfileEntity, {
        where: { userId: authorId },
      });
      return this.toDetailDto(
        savedPost,
        savedMedia,
        profile,
        false,
        false,
        dto.tags,
      );
    });

    if (this.tagService && result.copyrightTagId && result.characterTagId) {
      await this.tagService.linkHierarchyIfMissing(
        result.copyrightTagId,
        result.characterTagId,
      );
    }

    if (dto.tags && dto.tags.length > 0 && this.entityTaggingService) {
      await this.entityTaggingService.invalidateCache();
    }
    return result;
  }

  /**
   * Update post.
   */
  async update(
    authorId: AutoIncrementID,
    postId: AutoIncrementID,
    dto: UpdatePostReqDto,
  ): Promise<PostDetailResDto> {
    const post = await this.postRepo.findOne({ where: { id: postId } });
    if (!post) {
      throw new NotFoundException(`Post #${postId} not found`);
    }
    if (String(post.authorId) !== String(authorId)) {
      throw new ForbiddenException(
        'You do not have permission to edit this post',
      );
    }

    await this.validateBannedKeywords([
      dto.title,
      dto.caption,
      dto.characterName,
      dto.fandomName,
      ...(dto.tags || []),
      ...(dto.media || []).map((m) => m.caption),
    ]);

    if (this.settingsService && dto.status === EPostStatus.PUBLISHED) {
      try {
        const kosumeSetting = await this.settingsService.get<any>(
          SettingKeys.KOSUME,
        );
        if (
          kosumeSetting?.auto_approve_posts === false &&
          post.status === EPostStatus.HIDDEN
        ) {
          dto.status = EPostStatus.HIDDEN;
        }
      } catch {
        // Fallback gracefully
      }
    }

    const result = await this.dataSource.transaction(async (em) => {
      const oldSeriesId = post.seriesId ?? null;
      const oldPrimaryCharId = post.primaryCharacterId ?? null;

      if (dto.title !== undefined) post.title = dto.title;
      if (dto.caption !== undefined) post.caption = dto.caption;
      if (dto.postType !== undefined) post.postType = dto.postType;
      if (dto.albumCategory !== undefined)
        post.albumCategory = dto.albumCategory;
      if (dto.characterName !== undefined) {
        post.characterName = dto.characterName;
        if (dto.characterTagId === undefined && this.tagService) {
          const resolved = dto.characterName.trim()
            ? await this.tagService.resolveOrCreateCanonicalTag(
                dto.characterName,
                { userId: authorId },
                em,
                ETagCategory.CHARACTER,
              )
            : null;
          post.characterTagId = resolved?.id ?? null;
        }
      }
      if (dto.fandomName !== undefined) {
        post.fandomName = dto.fandomName;
        if (dto.copyrightTagId === undefined && this.tagService) {
          const resolved = dto.fandomName.trim()
            ? await this.tagService.resolveOrCreateCanonicalTag(
                dto.fandomName,
                { userId: authorId },
                em,
                ETagCategory.COPYRIGHT,
              )
            : null;
          post.copyrightTagId = resolved?.id ?? null;
        }
      }

      if (dto.seriesId !== undefined) {
        post.seriesId = dto.seriesId || null;
      } else if (dto.fandomName !== undefined && this.seriesService) {
        const resolvedSeries = dto.fandomName.trim()
          ? await this.seriesService.resolveOrCreateSeries(
              dto.fandomName.trim(),
              em,
            )
          : null;
        post.seriesId = resolvedSeries?.id ?? null;
      }

      const shouldSyncCharacters =
        dto.characterIds !== undefined ||
        dto.primaryCharacterId !== undefined ||
        dto.characterName !== undefined;

      let resolvedCharacterIds: AutoIncrementID[] = [];
      if (shouldSyncCharacters) {
        if (Array.isArray(dto.characterIds)) {
          resolvedCharacterIds = Array.from(
            new Set(dto.characterIds.map(String)),
          ) as AutoIncrementID[];
        }
        let nextPrimaryId: AutoIncrementID | null =
          dto.primaryCharacterId ?? resolvedCharacterIds[0] ?? null;

        if (
          !nextPrimaryId &&
          dto.characterName?.trim() &&
          this.characterService
        ) {
          const resolvedChar =
            await this.characterService.resolveOrCreateCharacter(
              dto.characterName.trim(),
              post.seriesId ?? null,
              dto.coverImageUrl ?? post.coverImageUrl ?? null,
              em,
            );
          nextPrimaryId = resolvedChar?.id ?? null;
          if (!post.seriesId && resolvedChar?.seriesId) {
            post.seriesId = resolvedChar.seriesId;
          }
        }

        if (
          nextPrimaryId &&
          !resolvedCharacterIds.some(
            (cid) => String(cid) === String(nextPrimaryId),
          )
        ) {
          resolvedCharacterIds.unshift(nextPrimaryId);
        }

        post.primaryCharacterId = nextPrimaryId;

        await em.delete(PostCharacterEntity, { postId });
        if (resolvedCharacterIds.length > 0) {
          const pcEntities = resolvedCharacterIds.map((cid, idx) =>
            em.create(PostCharacterEntity, {
              postId,
              characterId: cid,
              isPrimary:
                String(cid) === String(nextPrimaryId ?? '') || idx === 0,
              sortOrder: idx,
            }),
          );
          await em.save(PostCharacterEntity, pcEntities);
        }
      }

      if (dto.cosplayerCharacterId !== undefined)
        post.cosplayerCharacterId = dto.cosplayerCharacterId;
      if (dto.characterTagId !== undefined)
        post.characterTagId = dto.characterTagId;
      if (dto.copyrightTagId !== undefined)
        post.copyrightTagId = dto.copyrightTagId;
      if (dto.coverImageUrl !== undefined)
        post.coverImageUrl = dto.coverImageUrl;
      if (dto.collaborators !== undefined)
        post.collaborators = dto.collaborators;
      if (dto.isPublic !== undefined) post.isPublic = dto.isPublic;
      if (dto.enableWatermark !== undefined)
        post.enableWatermark = dto.enableWatermark;
      if (dto.status !== undefined) post.status = dto.status;

      if (dto.media !== undefined) {
        await em.delete(PostMediaEntity, { postId });
        const newMedia = dto.media.map((m, idx) =>
          em.create(PostMediaEntity, {
            postId,
            url: m.mediaUrl,
            mediaType: m.mediaType,
            fileId: m.fileId ?? null,
            width: m.width ?? null,
            height: m.height ?? null,
            sortOrder: m.sortOrder ?? idx,
            isCover: m.isCover ?? idx === 0,
            altText: m.caption ?? null,
          }),
        );
        if (newMedia.length > 0) {
          await em.save(PostMediaEntity, newMedia);
        }
        post.photosCount = newMedia.length;
      }

      const savedPost = await em.save(PostEntity, post);

      if (this.seriesService) {
        if (oldSeriesId) {
          await this.seriesService.reconcileCounts(oldSeriesId, em);
        }
        if (
          savedPost.seriesId &&
          String(savedPost.seriesId) !== String(oldSeriesId ?? '')
        ) {
          await this.seriesService.reconcileCounts(savedPost.seriesId, em);
        }
      }

      if (this.characterService) {
        if (oldPrimaryCharId) {
          await this.characterService.reconcileCounts(oldPrimaryCharId, em);
        }
        for (const cid of resolvedCharacterIds) {
          await this.characterService.reconcileCounts(cid, em);
        }
      }

      if (savedPost.cosplayerCharacterId) {
        await em.query(
          `UPDATE "cosplayer_characters" cc
           SET
             "albums_count" = COALESCE((
               SELECT COUNT(*)::int FROM "posts" p
               WHERE p."cosplayer_character_id" = cc."id"
                 AND p."deleted_at" IS NULL
                 AND p."status" = 'published'
                 AND p."is_public" = true
             ), 0),
             "photos_count" = COALESCE((
               SELECT COALESCE(SUM(p."photos_count"), 0)::int FROM "posts" p
               WHERE p."cosplayer_character_id" = cc."id"
                 AND p."deleted_at" IS NULL
                 AND p."status" = 'published'
                 AND p."is_public" = true
             ), 0)
           WHERE cc."id" = $1`,
          [savedPost.cosplayerCharacterId],
        );
      }

      if (dto.tags !== undefined && this.entityTaggingService) {
        await this.entityTaggingService.syncAuthorTagsInTransaction(
          em,
          ETaggableEntityType.POST,
          savedPost.id,
          { tagNames: dto.tags, ownerUserId: authorId },
          { userId: authorId },
        );
      }

      const [mediaList, profile] = await Promise.all([
        em.find(PostMediaEntity, {
          where: { postId },
          order: { sortOrder: 'ASC', id: 'ASC' },
        }),
        em.findOne(CosplayerProfileEntity, { where: { userId: authorId } }),
      ]);

      return this.toDetailDto(
        savedPost,
        mediaList,
        profile,
        false,
        false,
        dto.tags,
      );
    });

    if (this.tagService && result.copyrightTagId && result.characterTagId) {
      await this.tagService.linkHierarchyIfMissing(
        result.copyrightTagId,
        result.characterTagId,
      );
    }

    if (dto.tags !== undefined && this.entityTaggingService) {
      await this.entityTaggingService.invalidateCache();
    }
    return result;
  }

  /**
   * Delete post.
   */
  async delete(
    authorId: AutoIncrementID,
    postId: AutoIncrementID,
  ): Promise<void> {
    const post = await this.postRepo.findOne({ where: { id: postId } });
    if (!post) {
      throw new NotFoundException(`Post #${postId} not found`);
    }
    if (String(post.authorId) !== String(authorId)) {
      throw new ForbiddenException(
        'You do not have permission to delete this post',
      );
    }

    await this.dataSource.transaction(async (em) => {
      await em.softDelete(PostEntity, { id: postId });

      // Clean up entity tags & decrement usageCount
      const attachedTags = await em.find(EntityTagEntity, {
        where: { entityType: ETaggableEntityType.POST, entityId: postId },
      });
      if (attachedTags.length > 0) {
        await em.delete(
          EntityTagEntity,
          attachedTags.map((et) => et.id),
        );
        for (const et of attachedTags) {
          await em.query(
            `UPDATE tags SET usage_count = GREATEST(usage_count - 1, 0) WHERE id = $1`,
            [et.tagId],
          );
        }
      }
      if (post.cosplayerCharacterId) {
        const char = await em.findOne(CosplayerCharacterEntity, {
          where: { id: post.cosplayerCharacterId },
        });
        if (char) {
          char.albumsCount = Math.max(0, (char.albumsCount || 1) - 1);
          char.photosCount = Math.max(
            0,
            (char.photosCount || 0) - (post.photosCount || 1),
          );
          await em.save(CosplayerCharacterEntity, char);
        }
      }

      if (this.cosplayerLevelService) {
        await this.cosplayerLevelService.revokeByReference(
          COSPLAYER_EXP_ACTION.POST_PUBLISH,
          String(postId),
          em,
        );
      }

      if (this.seriesService && post.seriesId) {
        await this.seriesService.reconcileCounts(post.seriesId, em);
      }
      if (this.characterService && post.primaryCharacterId) {
        await this.characterService.reconcileCounts(
          post.primaryCharacterId,
          em,
        );
      }

      const profile = await em.findOne(CosplayerProfileEntity, {
        where: { userId: authorId },
      });
      if (profile && profile.albumsCount > 0) {
        await em.decrement(
          CosplayerProfileEntity,
          { userId: authorId },
          'albumsCount',
          1,
        );
      }
    });
  }

  /**
   * Admin: List posts and studio albums with rich QueryBuilder filtering.
   */
  async findAllAdmin(
    query: QueryParams,
  ): Promise<Paginated<PostSummaryResDto>> {
    const baseQb = this.postRepo
      .createQueryBuilder('post')
      .innerJoinAndSelect('post.author', 'author', 'author.deletedAt IS NULL')
      .where('post.deletedAt IS NULL');

    const paginated = await QueryBuilder.for(baseQb, query)
      .allowedFilters([
        this.enumFilter('postType', Object.values(EPostType)),
        this.enumFilter('albumCategory', Object.values(EAlbumCategory)),
        AllowedFilter.exact('authorId'),
        AllowedFilter.exact('isPublic'),
        this.enumFilter('status', Object.values(EPostStatus)),
        AllowedFilter.exact('isFeaturedWork'),
        AllowedFilter.exact('copyrightTagId'),
        AllowedFilter.exact('characterTagId'),
        AllowedFilter.partial('title'),
        AllowedFilter.partial('characterName'),
        AllowedFilter.partial('fandomName'),
        AllowedFilter.callback('search', (qb, value) => {
          const term = Array.isArray(value) ? String(value[0]) : String(value);
          const normalized = term.trim().toLowerCase();
          if (!normalized) return;
          qb.andWhere(
            new Brackets((b) => {
              b.where('LOWER(post.title) LIKE :sTerm', {
                sTerm: `%${normalized}%`,
              })
                .orWhere('LOWER(post.caption) LIKE :sTerm', {
                  sTerm: `%${normalized}%`,
                })
                .orWhere('LOWER(post.characterName) LIKE :sTerm', {
                  sTerm: `%${normalized}%`,
                })
                .orWhere('LOWER(post.fandomName) LIKE :sTerm', {
                  sTerm: `%${normalized}%`,
                })
                .orWhere(
                  `EXISTS (
                    SELECT 1 FROM entity_tags et
                    INNER JOIN tags t ON t.id = et.tag_id
                    WHERE et.entity_id = post.id
                      AND et.entity_type = 'post'
                      AND (
                        LOWER(t.name) LIKE :sTerm
                        OR LOWER(t.slug) LIKE :sTerm
                        OR EXISTS (
                          SELECT 1 FROM tag_aliases ta
                          WHERE ta.tag_id = t.id
                            AND LOWER(ta.alias_name) LIKE :sTerm
                        )
                        OR EXISTS (
                          SELECT 1 FROM tag_translations tt
                          WHERE tt.tag_id = t.id
                            AND LOWER(tt.translated_name) LIKE :sTerm
                        )
                      )
                  )`,
                  { sTerm: `%${normalized}%` },
                )
                .orWhere(
                  `EXISTS (
                    SELECT 1 FROM tags t
                    WHERE (t.id = post.copyright_tag_id OR t.id = post.character_tag_id)
                      AND (
                        LOWER(t.name) LIKE :sTerm
                        OR LOWER(t.slug) LIKE :sTerm
                        OR EXISTS (
                          SELECT 1 FROM tag_aliases ta
                          WHERE ta.tag_id = t.id
                            AND LOWER(ta.alias_name) LIKE :sTerm
                        )
                        OR EXISTS (
                          SELECT 1 FROM tag_translations tt
                          WHERE tt.tag_id = t.id
                            AND LOWER(tt.translated_name) LIKE :sTerm
                        )
                      )
                  )`,
                  { sTerm: `%${normalized}%` },
                );
            }),
          );
        }),
      ])
      .allowedSorts([
        'id',
        'title',
        'status',
        'publishedAt',
        'createdAt',
        'trendingScore',
        'likesCount',
        'viewsCount',
        'commentsCount',
        'photosCount',
      ])
      .defaultSort('-createdAt')
      .paginate();

    const postIds = paginated.data.map((p) => p.id);
    const authorIds = Array.from(
      new Set(paginated.data.map((p) => p.authorId)),
    );
    const [profileMap, mediaByPostId, tagsByPostId] = await Promise.all([
      this.loadProfileMap(authorIds),
      this.loadMediaPreviewsByPostIds(postIds),
      this.loadTagsByPostIds(postIds),
    ]);

    const mapped = paginated.data.map((post) => {
      const mediaSummary = mediaByPostId.get(String(post.id));
      return this.toSummaryDto(
        post,
        profileMap.get(String(post.authorId)),
        false,
        mediaSummary?.previews,
        false,
        tagsByPostId.get(String(post.id)),
        mediaSummary?.videoUrl,
      );
    });

    return new Paginated(
      await this.attachAuthorFrameVisuals(mapped),
      paginated.meta,
      paginated.links,
    );
  }

  /**
   * Admin: Get post detail by ID.
   */
  async findOneAdmin(postId: AutoIncrementID): Promise<PostDetailResDto> {
    const post = await this.postRepo.findOne({
      where: { id: postId },
      relations: ['author'],
    });
    if (!post) {
      throw new NotFoundException(`Post #${postId} not found`);
    }

    const [media, profile] = await Promise.all([
      this.mediaRepo.find({
        where: { postId },
        order: { sortOrder: 'ASC', id: 'ASC' },
      }),
      this.profileRepo.findOne({ where: { userId: post.authorId } }),
    ]);

    const [enriched] = await this.attachAuthorFrameVisuals([
      this.toDetailDto(post, media, profile, false),
    ]);
    return enriched;
  }

  /**
   * Admin: Toggle featured work placement.
   */
  async toggleFeatureAdmin(
    postId: AutoIncrementID,
    isFeatured?: boolean,
  ): Promise<PostDetailResDto> {
    const post = await this.postRepo.findOne({ where: { id: postId } });
    if (!post) {
      throw new NotFoundException(`Post #${postId} not found`);
    }

    post.isFeaturedWork =
      isFeatured !== undefined ? isFeatured : !post.isFeaturedWork;
    const saved = await this.postRepo.save(post);
    if (saved.isFeaturedWork && this.cosplayerLevelService) {
      await this.cosplayerLevelService.awardExp({
        userId: saved.authorId,
        action: COSPLAYER_EXP_ACTION.FEATURED_WORK,
        points: COSPLAYER_EXP_POINTS.FEATURED_WORK,
        idempotencyKey: `featured_work:${saved.id}`,
        referenceId: String(saved.id),
      });
    }
    return this.findOneAdmin(saved.id);
  }

  /**
   * Admin: Update post status and public visibility, sending notifications to author.
   */
  async updateStatusAdmin(
    postId: AutoIncrementID,
    status: EPostStatus,
    isPublic?: boolean,
    reason?: string,
  ): Promise<PostDetailResDto> {
    const post = await this.postRepo.findOne({ where: { id: postId } });
    if (!post) {
      throw new NotFoundException(`Post #${postId} not found`);
    }

    const oldStatus = post.status;
    post.status = status;
    if (isPublic !== undefined) {
      post.isPublic = isPublic;
    }
    const saved = await this.postRepo.save(post);

    if (this.cosplayerLevelService) {
      if (
        saved.status === EPostStatus.PUBLISHED &&
        saved.isPublic &&
        (Number(saved.photosCount || 0) >= 3 ||
          saved.postType === EPostType.VIDEO)
      ) {
        await this.cosplayerLevelService.awardExp({
          userId: saved.authorId,
          action: COSPLAYER_EXP_ACTION.POST_PUBLISH,
          points: COSPLAYER_EXP_POINTS.POST_PUBLISH,
          idempotencyKey: `post_publish:${saved.id}`,
          referenceId: String(saved.id),
          dailyCapCount: COSPLAYER_EXP_DAILY_CAPS.POST_PUBLISH_MAX_COUNT,
        });
      } else if (
        saved.status === EPostStatus.HIDDEN ||
        saved.status === EPostStatus.ARCHIVED
      ) {
        await this.cosplayerLevelService.revokeByReference(
          COSPLAYER_EXP_ACTION.POST_PUBLISH,
          String(saved.id),
        );
      }
    }

    if (oldStatus !== status) {
      try {
        const notifRepo =
          this.notificationRepo ||
          this.dataSource.getRepository(NotificationEntity);

        if (status === EPostStatus.PUBLISHED) {
          const notif = notifRepo.create({
            recipientUserId: post.authorId,
            category: ENotificationCategory.SYSTEM,
            type: ENotificationType.SECURITY,
            title: 'Bài viết của bạn đã được phê duyệt 🎉',
            description: `Bài viết "${post.title}" của bạn đã được kiểm duyệt thành công và hiện đã hiển thị công khai trên hệ thống.`,
            actionUrl: `/posts/${post.slug || post.id}`,
            previewImageUrl: post.coverImageUrl,
            subjectType: 'post',
            subjectId: post.id,
          });
          await notifRepo.save(notif);
        } else if (
          status === EPostStatus.HIDDEN ||
          status === EPostStatus.ARCHIVED
        ) {
          const rejectReason = reason?.trim()
            ? `Lý do: ${reason.trim()}`
            : 'Lý do: Nội dung chưa đáp ứng tiêu chuẩn cộng đồng hoặc chất lượng cosplay của nền tảng.';

          const notif = notifRepo.create({
            recipientUserId: post.authorId,
            category: ENotificationCategory.SYSTEM,
            type: ENotificationType.SECURITY,
            title: 'Bài viết của bạn chưa được duyệt',
            description: `Bài viết "${post.title}" chưa được phê duyệt. ${rejectReason}`,
            actionUrl: `/profile`,
            previewImageUrl: post.coverImageUrl,
            subjectType: 'post',
            subjectId: post.id,
          });
          await notifRepo.save(notif);
        }
      } catch (err: any) {
        this.logger.warn(
          `Failed to notify author #${post.authorId} on status change: ${err?.message || err}`,
        );
      }
    }

    return this.findOneAdmin(saved.id);
  }

  /**
   * Daily Cron: Checks pending posts and emails admins if pending count > 10.
   * Consolidates recipient admins into 1 email using To + CC.
   */
  async sendDailyPendingPostsDigest(): Promise<string> {
    const pendingCount = await this.postRepo.count({
      where: {
        status: EPostStatus.HIDDEN,
        deletedAt: IsNull(),
      },
    });

    if (pendingCount <= 10) {
      return `Hiện có ${pendingCount} bài viết chờ duyệt (chưa vượt ngưỡng > 10). Không cần gửi email.`;
    }

    const adminRepo =
      this.adminUserRepo || this.dataSource.getRepository(AdminUserEntity);

    const admins = await adminRepo.find({
      select: ['id', 'email', 'notifications'],
      where: { deletedAt: IsNull() },
    });

    const eligibleEmails = admins
      .filter((admin) => {
        if (!admin.email || !admin.email.trim()) return false;
        if (
          admin.notifications &&
          typeof admin.notifications === 'object' &&
          admin.notifications.email === false
        ) {
          return false;
        }
        return true;
      })
      .map((admin) => admin.email.trim());

    if (eligibleEmails.length === 0) {
      return `Có ${pendingCount} bài viết chờ duyệt nhưng không tìm thấy Admin nào bật nhận email thông báo.`;
    }

    const to = eligibleEmails[0];
    const cc = eligibleEmails.length > 1 ? eligibleEmails.slice(1) : undefined;

    const adminBaseUrl =
      this.configService
        ?.get('app.corsOrigin', { infer: true })
        ?.split(',')?.[0] || 'http://localhost:3000';
    const reviewUrl = `${adminBaseUrl}/posts?status=hidden`;

    if (this.emailQueueService) {
      await this.emailQueueService.sendMail({
        to,
        cc,
        subject: `[Kosume Admin] Thông báo: Có ${pendingCount} bài viết đang chờ kiểm duyệt`,
        template: 'admin-pending-posts-digest',
        context: {
          pendingCount,
          reviewUrl,
          currentDate: new Date().toLocaleDateString('vi-VN'),
        },
        source: EEmailLogSource.SYSTEM,
      });
    }

    this.logger.log(
      `Daily pending posts digest enqueued: To=${to}, CC=${cc ? cc.length : 0} admins, PendingCount=${pendingCount}`,
    );

    return `Đã gửi 1 email digest (To: ${to}, CC: ${cc ? cc.length : 0} admins) cho ${pendingCount} bài viết chờ duyệt.`;
  }

  /**
   * Admin: Delete post and decrement counters.
   */
  async deleteAdmin(postId: AutoIncrementID): Promise<void> {
    const post = await this.postRepo.findOne({ where: { id: postId } });
    if (!post) {
      throw new NotFoundException(`Post #${postId} not found`);
    }

    await this.dataSource.transaction(async (em) => {
      await em.softDelete(PostEntity, { id: postId });

      // Clean up entity tags & decrement usageCount
      const attachedTags = await em.find(EntityTagEntity, {
        where: { entityType: ETaggableEntityType.POST, entityId: postId },
      });
      if (attachedTags.length > 0) {
        await em.delete(
          EntityTagEntity,
          attachedTags.map((et) => et.id),
        );
        for (const et of attachedTags) {
          await em.query(
            `UPDATE tags SET usage_count = GREATEST(usage_count - 1, 0) WHERE id = $1`,
            [et.tagId],
          );
        }
      }
      if (post.copyrightTagId) {
        await em.query(
          `UPDATE tags SET usage_count = GREATEST(usage_count - 1, 0) WHERE id = $1`,
          [post.copyrightTagId],
        );
      }
      if (post.characterTagId) {
        await em.query(
          `UPDATE tags SET usage_count = GREATEST(usage_count - 1, 0) WHERE id = $1`,
          [post.characterTagId],
        );
      }

      if (this.cosplayerLevelService) {
        await this.cosplayerLevelService.revokeByReference(
          COSPLAYER_EXP_ACTION.POST_PUBLISH,
          String(postId),
          em,
        );
      }

      const profile = await em.findOne(CosplayerProfileEntity, {
        where: { userId: post.authorId },
      });
      if (profile && profile.albumsCount > 0) {
        await em.decrement(
          CosplayerProfileEntity,
          { userId: post.authorId },
          'albumsCount',
          1,
        );
      }
    });
  }

  /**
   * Toggle like on post.
   */
  async toggleLike(
    userId: AutoIncrementID,
    postId: AutoIncrementID,
  ): Promise<{ liked: boolean; likesCount: number }> {
    const post = await this.postRepo.findOne({ where: { id: postId } });
    PostPolicy.assertReadable(post, userId);

    return await this.dataSource.transaction(async (em) => {
      const existing = await em.findOne(PostLikeEntity, {
        where: { userId, postId },
      });

      if (existing) {
        await em.delete(PostLikeEntity, { id: existing.id });
        await em.decrement(PostEntity, { id: postId }, 'likesCount', 1);
        await em.decrement(
          CosplayerProfileEntity,
          { userId: post.authorId },
          'totalLikesCount',
          1,
        );
        const updated = await em.findOneOrFail(PostEntity, {
          where: { id: postId },
        });
        const safeCount = Math.max(0, Number(updated.likesCount));
        if (Number(updated.likesCount) < 0) {
          await em.update(PostEntity, { id: postId }, { likesCount: 0 });
        }
        return { liked: false, likesCount: safeCount };
      } else {
        const like = em.create(PostLikeEntity, { userId, postId });
        await em.save(like);
        await em.increment(PostEntity, { id: postId }, 'likesCount', 1);
        await em.increment(
          CosplayerProfileEntity,
          { userId: post.authorId },
          'totalLikesCount',
          1,
        );
        if (post.authorId && String(userId) !== String(post.authorId)) {
          const notification = em.create(NotificationEntity, {
            recipientUserId: post.authorId,
            actorUserId: userId,
            category: ENotificationCategory.SOCIAL,
            type: ENotificationType.LIKE,
            title: 'đã thích bài viết của bạn',
            description: post.title,
            actionUrl: `/posts/${post.slug || post.id}`,
            previewImageUrl: post.coverImageUrl ?? null,
            subjectType: 'post',
            subjectId: post.id,
          });
          await em.save(NotificationEntity, notification);

          if (this.cosplayerLevelService) {
            const liker = await em.findOne(UserEntity, {
              where: { id: userId },
              select: ['id', 'verifiedAt'],
            });
            if (liker?.verifiedAt) {
              await this.cosplayerLevelService.awardExp(
                {
                  userId: post.authorId,
                  action: COSPLAYER_EXP_ACTION.POST_LIKE,
                  points: COSPLAYER_EXP_POINTS.POST_LIKE,
                  idempotencyKey: `post_like:${postId}:${userId}`,
                  referenceId: String(postId),
                  dailyCapPoints: COSPLAYER_EXP_DAILY_CAPS.POST_LIKE_MAX_POINTS,
                  metadata: { postId, likerUserId: userId },
                },
                em,
              );
            }
          }
        }
        const updated = await em.findOneOrFail(PostEntity, {
          where: { id: postId },
        });
        return {
          liked: true,
          likesCount: Math.max(0, Number(updated.likesCount)),
        };
      }
    });
  }

  // =================== COMMENTS ===================

  async findComments(
    postIdOrSlug: AutoIncrementID,
    query: QueryParams,
    currentUserId?: AutoIncrementID,
  ): Promise<Paginated<PostCommentResDto>> {
    let resolvedPostId = postIdOrSlug;
    if (!/^\d+$/.test(String(postIdOrSlug))) {
      let post = await this.postRepo.findOne({
        where: { slug: String(postIdOrSlug) },
      });
      if (!post) {
        const raw = String(postIdOrSlug || '').trim();
        let decoded = raw;
        try {
          decoded = decodeURIComponent(raw).trim();
        } catch {
          // ignore
        }
        const hyphenated = decoded.replace(/\s+/g, '-').toLowerCase();
        const spaced = decoded.replace(/-/g, ' ');
        const alternateSlugs = Array.from(
          new Set([decoded, hyphenated, spaced]),
        ).filter((s) => s && s !== String(postIdOrSlug));

        if (alternateSlugs.length > 0) {
          post = await this.postRepo.findOne({
            where: alternateSlugs.map((slug) => ({ slug })),
          });
        }
      }
      resolvedPostId = (post ? post.id : '0') as unknown as AutoIncrementID;
    }

    const visiblePost = await this.postRepo.findOne({
      where: { id: resolvedPostId },
    });
    PostPolicy.assertReadable(visiblePost, currentUserId);

    const baseQb = this.commentRepo
      .createQueryBuilder('comment')
      .leftJoinAndSelect('comment.author', 'author')
      .where('comment.postId = :postId', { postId: resolvedPostId });

    const paginated = await QueryBuilder.for(baseQb, query)
      .allowedSorts(['createdAt', 'likesCount'])
      .defaultSort('createdAt')
      .paginate();

    const commentIds = paginated.data.map((c) => c.id);
    let likedCommentIds = new Set<string>();

    if (currentUserId && commentIds.length > 0) {
      const likes = await this.commentLikeRepo.find({
        where: { userId: currentUserId, commentId: In(commentIds) },
      });
      likedCommentIds = new Set(likes.map((l) => String(l.commentId)));
    }

    const userIds = Array.from(new Set(paginated.data.map((c) => c.authorId)));
    const profiles =
      userIds.length > 0
        ? await this.profileRepo.find({ where: { userId: In(userIds) } })
        : [];
    const profileMap = new Map(profiles.map((p) => [String(p.userId), p]));

    const mapped = paginated.data.map((c) => {
      const profile = profileMap.get(String(c.authorId));
      return {
        id: c.id,
        postId: c.postId,
        userId: c.authorId,
        parentCommentId: c.parentId ?? null,
        content: c.content,
        likesCount: Number(c.likesCount || 0),
        author: {
          id: c.authorId,
          displayName:
            profile?.displayName || c.author?.fullName || `User #${c.authorId}`,
          handle: profile
            ? `@${profile.slug}`
            : c.author?.username
              ? `@${c.author.username}`
              : `@user${c.authorId}`,
          avatarUrl: profile?.avatarUrl ?? c.author?.avatar ?? null,
          isVerified: profile?.isVerified ?? false,
        },
        isLikedByCurrentUser: likedCommentIds.has(String(c.id)),
        createdAt: c.createdAt,
      };
    });

    return new Paginated(mapped, paginated.meta, paginated.links);
  }

  async addComment(
    userId: AutoIncrementID,
    postId: AutoIncrementID,
    dto: CreatePostCommentReqDto,
  ): Promise<PostCommentResDto> {
    const post = await this.postRepo.findOne({ where: { id: postId } });
    PostPolicy.assertReadable(post, userId);

    const comment = this.commentRepo.create({
      postId,
      authorId: userId,
      content: dto.content,
      parentId: dto.parentCommentId ?? null,
      likesCount: 0,
    });

    const saved = await this.dataSource.transaction(async (em) => {
      const savedComment = await em.save(PostCommentEntity, comment);
      await em.increment(PostEntity, { id: postId }, 'commentsCount', 1);
      if (post.authorId && String(userId) !== String(post.authorId)) {
        const notification = em.create(NotificationEntity, {
          recipientUserId: post.authorId,
          actorUserId: userId,
          category: ENotificationCategory.SOCIAL,
          type: ENotificationType.COMMENT,
          title: 'đã bình luận bài viết của bạn',
          description: `"${dto.content.slice(0, 100)}" — ${post.title}`,
          actionUrl: `/posts/${post.slug || post.id}`,
          previewImageUrl: post.coverImageUrl ?? null,
          subjectType: 'post',
          subjectId: post.id,
        });
        await em.save(NotificationEntity, notification);
      }
      return savedComment;
    });

    const [user, profile] = await Promise.all([
      this.userRepo.findOne({ where: { id: userId } }),
      this.profileRepo.findOne({ where: { userId } }),
    ]);

    return {
      id: saved.id,
      postId: saved.postId,
      userId: saved.authorId,
      parentCommentId: saved.parentId ?? null,
      content: saved.content,
      likesCount: 0,
      author: {
        id: userId,
        displayName:
          profile?.displayName || user?.fullName || `User #${userId}`,
        handle: profile
          ? `@${profile.slug}`
          : user?.username
            ? `@${user.username}`
            : `@user${userId}`,
        avatarUrl: profile?.avatarUrl ?? user?.avatar ?? null,
        isVerified: profile?.isVerified ?? false,
      },
      isLikedByCurrentUser: false,
      createdAt: saved.createdAt,
    };
  }

  async deleteComment(
    userId: AutoIncrementID,
    commentId: AutoIncrementID,
  ): Promise<void> {
    const comment = await this.commentRepo.findOne({
      where: { id: commentId },
    });
    if (!comment) {
      throw new NotFoundException(`Comment #${commentId} not found`);
    }
    if (String(comment.authorId) !== String(userId)) {
      throw new ForbiddenException(
        'You do not have permission to delete this comment',
      );
    }

    await this.dataSource.transaction(async (em) => {
      await em.delete(PostCommentEntity, { id: commentId });
      await em.decrement(
        PostEntity,
        { id: comment.postId },
        'commentsCount',
        1,
      );
    });
  }

  async toggleCommentLike(
    userId: AutoIncrementID,
    commentId: AutoIncrementID,
  ): Promise<{ liked: boolean; likesCount: number }> {
    const comment = await this.commentRepo.findOne({
      where: { id: commentId },
    });
    if (!comment) {
      throw new NotFoundException(`Comment #${commentId} not found`);
    }

    const post = await this.postRepo.findOne({ where: { id: comment.postId } });
    PostPolicy.assertReadable(post, userId);

    return await this.dataSource.transaction(async (em) => {
      const existing = await em.findOne(PostCommentLikeEntity, {
        where: { userId, commentId },
      });

      if (existing) {
        await em.delete(PostCommentLikeEntity, { id: existing.id });
        await em.decrement(
          PostCommentEntity,
          { id: commentId },
          'likesCount',
          1,
        );
        const updated = await em.findOneOrFail(PostCommentEntity, {
          where: { id: commentId },
        });
        const safeCount = Math.max(0, Number(updated.likesCount));
        if (Number(updated.likesCount) < 0) {
          await em.update(
            PostCommentEntity,
            { id: commentId },
            { likesCount: 0 },
          );
        }
        return { liked: false, likesCount: safeCount };
      } else {
        const like = em.create(PostCommentLikeEntity, { userId, commentId });
        await em.save(like);
        await em.increment(
          PostCommentEntity,
          { id: commentId },
          'likesCount',
          1,
        );
        const updated = await em.findOneOrFail(PostCommentEntity, {
          where: { id: commentId },
        });
        return {
          liked: true,
          likesCount: Math.max(0, Number(updated.likesCount)),
        };
      }
    });
  }

  // =================== MAPPERS ===================

  private async mapPostsToSummaries(
    posts: PostEntity[],
    currentUserId?: AutoIncrementID,
    forceLiked = false,
  ): Promise<PostSummaryResDto[]> {
    const postIds = posts.map((p) => p.id);
    if (postIds.length === 0) return [];

    let likedPostIds = new Set<string>();
    let savedPostIds = new Set<string>();

    if (currentUserId) {
      const [likes, savedItems] = await Promise.all([
        forceLiked
          ? Promise.resolve([])
          : this.likeRepo.find({
              where: { userId: currentUserId, postId: In(postIds) },
            }),
        this.dataSource
          .getRepository(CollectionItemEntity)
          .createQueryBuilder('item')
          .innerJoin('item.collection', 'col')
          .where('col.userId = :userId', { userId: currentUserId })
          .andWhere('item.postId IN (:...postIds)', { postIds })
          .select(['item.postId AS "postId"'])
          .getRawMany(),
      ]);
      likedPostIds = new Set(likes.map((l) => String(l.postId)));
      savedPostIds = new Set(savedItems.map((s) => String(s.postId)));
    }

    const authorIds = Array.from(new Set(posts.map((p) => p.authorId)));
    const [profileMap, mediaByPostId, tagsByPostId] = await Promise.all([
      this.loadProfileMap(authorIds),
      this.loadMediaPreviewsByPostIds(postIds),
      this.loadTagsByPostIds(postIds),
    ]);

    return this.attachAuthorFrameVisuals(
      posts.map((post) => {
        const profile = profileMap.get(String(post.authorId));
        const mediaSummary = mediaByPostId.get(String(post.id));
        const tags = tagsByPostId.get(String(post.id));
        return this.toSummaryDto(
          post,
          profile,
          forceLiked || likedPostIds.has(String(post.id)),
          mediaSummary?.previews,
          savedPostIds.has(String(post.id)),
          tags,
          mediaSummary?.videoUrl,
        );
      }),
    );
  }

  private async loadProfileMap(
    userIds: AutoIncrementID[],
  ): Promise<Map<string, CosplayerProfileEntity>> {
    if (userIds.length === 0) {
      return new Map();
    }
    const profiles = await this.profileRepo.find({
      where: { userId: In(userIds) },
    });
    return new Map(profiles.map((p) => [String(p.userId), p]));
  }

  private async loadMediaPreviewsByPostIds(
    postIds: AutoIncrementID[],
  ): Promise<Map<string, { previews: string[]; videoUrl: string | null }>> {
    const mediaByPostId = new Map<
      string,
      { previews: string[]; videoUrl: string | null }
    >();
    if (postIds.length === 0) {
      return mediaByPostId;
    }
    const mediaRows = await this.mediaRepo.find({
      where: { postId: In(postIds) },
      order: { sortOrder: 'ASC', id: 'ASC' },
    });
    for (const item of mediaRows) {
      const key = String(item.postId);
      const existing = mediaByPostId.get(key) ?? {
        previews: [],
        videoUrl: null,
      };
      if (item.mediaType === EMediaType.VIDEO) {
        if (!existing.videoUrl) {
          existing.videoUrl = item.url;
        }
      } else if (existing.previews.length < 4) {
        existing.previews.push(item.url);
      }
      mediaByPostId.set(key, existing);
    }
    return mediaByPostId;
  }

  private async loadTagsByPostIds(
    postIds: (AutoIncrementID | string)[],
  ): Promise<Map<string, string[]>> {
    const map = new Map<string, string[]>();
    if (!postIds || postIds.length === 0) return map;

    try {
      const entityTags = await this.entityTagRepo.find({
        where: {
          entityType: ETaggableEntityType.POST,
          entityId: In(postIds.map((id) => Number(id))),
        },
        relations: ['tag'],
        order: { sortOrder: 'ASC' },
      });

      for (const et of entityTags) {
        if (et.tag?.name) {
          const key = String(et.entityId);
          const existing = map.get(key) || [];
          existing.push(et.tag.name);
          map.set(key, existing);
        }
      }
    } catch {
      // Ignore if entity_tags table is not populated yet
    }
    return map;
  }

  private async attachAuthorFrameVisuals<T extends PostSummaryResDto>(
    items: T[],
  ): Promise<T[]> {
    if (!this.cosplayerLevelService || items.length === 0) return items;
    const map = await this.cosplayerLevelService.resolveFrameVisualsMap(
      items.map((i) => i.author.equippedFrameId),
    );
    return items.map((item) => {
      const frameId = item.author.equippedFrameId;
      if (!frameId) return item;
      const vis = map.get(frameId);
      if (!vis) return item;
      return {
        ...item,
        author: {
          ...item.author,
          equippedFrameImageUrl: vis.imageUrl,
          equippedFrameScaleRatio: vis.scaleRatio,
        },
      };
    });
  }

  private toSummaryDto(
    post: PostEntity,
    profile?: CosplayerProfileEntity | null,
    isLiked = false,
    previewUrls?: string[],
    isSaved = false,
    tagsFromManagement?: string[],
    videoUrl?: string | null,
  ): PostSummaryResDto {
    const collagePreviewUrls =
      previewUrls && previewUrls.length > 0
        ? previewUrls.slice(0, 4)
        : post.coverImageUrl
          ? [post.coverImageUrl]
          : [];
    const tagNamesCache = Array.from(
      new Set(
        [
          ...(tagsFromManagement || []),
          post.characterName,
          post.fandomName,
        ].filter(
          (v): v is string => typeof v === 'string' && v.trim().length > 0,
        ),
      ),
    );

    return {
      id: post.id,
      slug: post.slug,
      title: post.title,
      caption: post.caption ?? null,
      postType: post.postType,
      albumCategory: post.albumCategory,
      seriesId: post.seriesId ?? null,
      primaryCharacterId: post.primaryCharacterId ?? null,
      characterName: post.characterName ?? null,
      fandomName: post.fandomName ?? null,
      coverImageUrl: post.coverImageUrl,
      videoUrl: videoUrl ?? null,
      isCollage: collagePreviewUrls.length >= 2,
      collagePreviewUrls,
      tagNamesCache,
      collaborators: post.collaborators || [],
      isPublic: post.isPublic,
      status: post.status,
      isFeaturedWork: post.isFeaturedWork,
      photosCount: post.photosCount,
      likesCount: Number(post.likesCount || 0),
      commentsCount: Number(post.commentsCount || 0),
      savesCount: Number(post.savesCount || 0),
      sharesCount: Number(post.sharesCount || 0),
      viewsCount: Number(post.viewsCount || 0),
      trendingScore: Number(post.trendingScore || 0),
      publishedAt: post.publishedAt,
      author: {
        id: post.authorId,
        displayName:
          profile?.displayName ||
          post.author?.fullName ||
          `Author #${post.authorId}`,
        handle: profile
          ? `@${profile.slug}`
          : post.author?.username
            ? `@${post.author.username}`
            : `@author${post.authorId}`,
        avatarUrl: profile?.avatarUrl ?? post.author?.avatar ?? null,
        isVerified: profile?.isVerified ?? false,
        level: profile ? Number(profile.level || 1) : 1,
        equippedFrameId: profile?.equippedFrameId ?? null,
      },
      isLikedByCurrentUser: isLiked,
      isSavedByCurrentUser: isSaved,
    };
  }

  private toDetailDto(
    post: PostEntity,
    media: PostMediaEntity[],
    profile?: CosplayerProfileEntity | null,
    isLiked = false,
    isSaved = false,
    tagsFromManagement?: string[],
  ): PostDetailResDto {
    const previewUrls = media
      .filter((m) => m.mediaType !== EMediaType.VIDEO)
      .slice(0, 4)
      .map((m) => m.url);
    const videoUrl =
      media.find((m) => m.mediaType === EMediaType.VIDEO)?.url ?? null;
    return {
      ...this.toSummaryDto(
        post,
        profile,
        isLiked,
        previewUrls,
        isSaved,
        tagsFromManagement,
        videoUrl,
      ),
      enableWatermark: post.enableWatermark,
      cosplayerCharacterId: post.cosplayerCharacterId ?? null,
      characterTagId: post.characterTagId ?? null,
      copyrightTagId: post.copyrightTagId ?? null,
      media: media.map((m) => this.toMediaDto(m)),
      createdAt: post.createdAt,
      updatedAt: post.updatedAt,
    };
  }

  private toMediaDto(m: PostMediaEntity): PostMediaResDto {
    return {
      id: m.id,
      postId: m.postId,
      fileId: m.fileId ?? null,
      mediaUrl: m.url,
      mediaType: m.mediaType,
      width: m.width ?? null,
      height: m.height ?? null,
      sortOrder: m.sortOrder,
      isCover: m.isCover,
      caption: m.altText ?? null,
    };
  }
}
