import {
  AllowedFilter,
  QueryBuilder,
  QueryParams,
} from '../../../common/query-builder';
import { Paginated } from '../../../common/dto/offset-pagination/paginated.dto';
import { AutoIncrementID } from '../../../common/types/common.type';
import { slugifyAscii } from '../../../common/utils/slug.util';
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, IsNull, Repository } from 'typeorm';
import { CosplayerCharacterEntity } from '../../cosplayer/entities/cosplayer-character.entity';
import { CosplayerProfileEntity } from '../../cosplayer/entities/cosplayer-profile.entity';
import {
  EEntityStatus,
  LocalizedContentMap,
} from '../../series/constants/series.constant';
import { SeriesEntity } from '../../series/entities/series.entity';
import { SeriesService } from '../../series/services/series.service';
import {
  CharacterCosplayerResDto,
  CharacterDetailResDto,
  CharacterSummaryResDto,
  CreateCharacterReqDto,
  UpdateCharacterReqDto,
} from '../dto/character.dto';
import { CharacterEntity } from '../entities/character.entity';

@Injectable()
export class CharacterService {
  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
    @InjectRepository(CharacterEntity)
    private readonly characterRepo: Repository<CharacterEntity>,
    @InjectRepository(SeriesEntity)
    private readonly seriesRepo: Repository<SeriesEntity>,
    private readonly seriesService: SeriesService,
  ) {}

  private normalizeName(raw: string): {
    displayName: string;
    normalizedName: string;
    unaccentedName: string;
    slug: string;
  } {
    const displayName = raw.trim().replace(/\s+/g, ' ');
    const normalizedName = displayName.toLowerCase();
    const unaccentedName = normalizedName
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd');
    const slug =
      slugifyAscii(displayName) || `character-${Date.now().toString(36)}`;
    return { displayName, normalizedName, unaccentedName, slug };
  }

  private getLocalizedField(
    translations: LocalizedContentMap | undefined,
    locale: string,
    field: 'name' | 'summary' | 'wiki',
  ): string | null {
    if (!translations) return null;
    const cleanLocale = locale === 'vi' ? 'vi' : 'en';
    const primary = translations[cleanLocale]?.[field];
    if (primary) return primary;
    const fallback = translations.en?.[field] ?? translations.vi?.[field];
    return fallback ?? null;
  }

  toSummaryDto(char: CharacterEntity, locale = 'en'): CharacterSummaryResDto {
    return {
      id: char.id,
      seriesId: char.seriesId ?? null,
      series: char.series
        ? {
            id: char.series.id,
            slug: char.series.slug,
            name: char.series.name,
            posterUrl: char.series.posterUrl ?? null,
          }
        : null,
      slug: char.slug,
      name: char.name,
      translatedName: this.getLocalizedField(char.translations, locale, 'name'),
      shortSummary: this.getLocalizedField(
        char.translations,
        locale,
        'summary',
      ),
      avatarUrl: char.avatarUrl ?? null,
      bannerUrl: char.bannerUrl ?? null,
      safetyRating: char.safetyRating,
      status: char.status,
      isOfficial: char.isOfficial,
      postsCount: Number(char.postsCount || 0),
      cosplayersCount: Number(char.cosplayersCount || 0),
      createdAt: char.createdAt,
      updatedAt: char.updatedAt,
    };
  }

  async findAll(
    query: QueryParams,
    locale = 'en',
    publicOnly = true,
  ): Promise<Paginated<CharacterSummaryResDto>> {
    const qb = this.characterRepo
      .createQueryBuilder('character')
      .leftJoinAndSelect('character.series', 'series')
      .where('character.deletedAt IS NULL');

    if (publicOnly) {
      qb.andWhere('character.status = :activeStatus', {
        activeStatus: EEntityStatus.ACTIVE,
      });
    }

    const paginated = await QueryBuilder.for(qb, query)
      .allowedFilters([
        'name',
        'slug',
        AllowedFilter.exact('seriesId'),
        AllowedFilter.exact('safetyRating'),
        AllowedFilter.exact('isOfficial'),
        AllowedFilter.exact('status'),
        AllowedFilter.callback('search', (builder, value) => {
          const term = Array.isArray(value) ? String(value[0]) : String(value);
          const clean = term.trim().toLowerCase();
          if (!clean) return;
          builder.andWhere(
            `(LOWER(character.name) LIKE :q OR LOWER(character.unaccentedName) LIKE :q OR LOWER(character.slug) LIKE :q OR LOWER(character.aliases::text) LIKE :q OR LOWER(series.name) LIKE :q)`,
            { q: `%${clean}%` },
          );
        }),
      ])
      .allowedSorts([
        'name',
        'postsCount',
        'cosplayersCount',
        'createdAt',
        'updatedAt',
      ])
      .defaultSort('-postsCount')
      .paginate();

    const mapped = paginated.data.map((item) =>
      this.toSummaryDto(item, locale),
    );
    return new Paginated(mapped, paginated.meta, paginated.links);
  }

  async findBySlug(
    slug: string,
    locale = 'en',
  ): Promise<CharacterDetailResDto> {
    const decoded = decodeURIComponent(slug).trim();
    const char = await this.characterRepo.findOne({
      where: { slug: decoded, deletedAt: IsNull() },
      relations: ['series'],
    });

    if (!char) {
      throw new NotFoundException(`Character "${slug}" not found`);
    }

    return {
      ...this.toSummaryDto(char, locale),
      translations: char.translations || {},
      aliases: char.aliases || [],
    };
  }

  async findById(
    id: AutoIncrementID,
    locale = 'en',
  ): Promise<CharacterDetailResDto> {
    const char = await this.characterRepo.findOne({
      where: { id, deletedAt: IsNull() },
      relations: ['series'],
    });
    if (!char) {
      throw new NotFoundException(`Character #${id} not found`);
    }
    return this.findBySlug(char.slug, locale);
  }

  async getCosplayersBySlug(
    slug: string,
    limit = 24,
  ): Promise<{ items: CharacterCosplayerResDto[] }> {
    const decoded = decodeURIComponent(slug).trim();
    const char = await this.characterRepo.findOne({
      where: { slug: decoded, deletedAt: IsNull() },
    });
    if (!char) {
      throw new NotFoundException(`Character "${slug}" not found`);
    }

    const safeLimit = Math.min(Math.max(limit, 1), 60);

    const rows = await this.dataSource
      .getRepository(CosplayerCharacterEntity)
      .createQueryBuilder('cc')
      .innerJoin(
        CosplayerProfileEntity,
        'cp',
        'cp.userId = cc.userId AND cp.deletedAt IS NULL',
      )
      .select([
        'cc.id AS "id"',
        'cc.characterName AS "characterName"',
        'cc.seriesName AS "seriesName"',
        'cc.coverImageUrl AS "coverImageUrl"',
        'cc.albumsCount AS "albumsCount"',
        'cc.photosCount AS "photosCount"',
        'cp.id AS "profileId"',
        'cp.userId AS "userId"',
        'cp.slug AS "profileSlug"',
        'cp.displayName AS "displayName"',
        'cp.avatarUrl AS "avatarUrl"',
        'cp.isVerified AS "isVerified"',
        'cp.roleBadge AS "roleBadge"',
      ])
      .where('cc.characterId = :charId', { charId: char.id })
      .orderBy('cc.albumsCount', 'DESC')
      .addOrderBy('cc.photosCount', 'DESC')
      .limit(safeLimit)
      .getRawMany();

    return {
      items: rows.map((r) => ({
        id: String(r.id) as AutoIncrementID,
        characterName: r.characterName,
        seriesName: r.seriesName,
        coverImageUrl: r.coverImageUrl || '',
        albumsCount: Number(r.albumsCount || 0),
        photosCount: Number(r.photosCount || 0),
        cosplayer: {
          id: String(r.profileId) as AutoIncrementID,
          userId: String(r.userId) as AutoIncrementID,
          slug: r.profileSlug,
          displayName: r.displayName,
          avatarUrl: r.avatarUrl ?? null,
          isVerified: Boolean(r.isVerified),
          roleBadge: r.roleBadge ?? null,
        },
      })),
    };
  }

  async resolveOrCreateCharacter(
    rawName: string,
    seriesId?: AutoIncrementID | null,
    avatarUrl?: string | null,
    manager?: EntityManager,
    initialStatus: EEntityStatus = EEntityStatus.PENDING,
  ): Promise<CharacterEntity | null> {
    const trimmed = rawName?.trim();
    if (!trimmed) return null;

    const parsed = this.normalizeName(trimmed);
    const run = async (em: EntityManager): Promise<CharacterEntity> => {
      // 1. Exact match in same series
      if (seriesId) {
        const sameSeries = await em.findOne(CharacterEntity, {
          where: {
            seriesId,
            normalizedName: parsed.normalizedName,
            deletedAt: IsNull(),
          },
        });
        if (sameSeries) return sameSeries;
      }

      // 2. Fallback match across characters if no series specified or standalone exists
      const existing = await em.findOne(CharacterEntity, {
        where: seriesId
          ? {
              seriesId: IsNull(),
              normalizedName: parsed.normalizedName,
              deletedAt: IsNull(),
            }
          : {
              normalizedName: parsed.normalizedName,
              deletedAt: IsNull(),
            },
        order: { id: 'ASC' },
      });

      if (existing) {
        if (seriesId && !existing.seriesId) {
          existing.seriesId = seriesId;
          await em.save(CharacterEntity, existing);
          await this.seriesService.reconcileCounts(seriesId, em);
        }
        return existing;
      }

      let uniqueSlug = parsed.slug;
      const slugConflict = await em.findOne(CharacterEntity, {
        where: { slug: uniqueSlug, deletedAt: IsNull() },
      });
      if (slugConflict) {
        uniqueSlug = `${parsed.slug}-${Date.now().toString(36).slice(-4)}`;
      }

      const entity = em.create(CharacterEntity, {
        seriesId: seriesId ?? null,
        slug: uniqueSlug,
        name: parsed.displayName,
        normalizedName: parsed.normalizedName,
        unaccentedName: parsed.unaccentedName,
        avatarUrl: avatarUrl || null,
        status: initialStatus,
        isOfficial: initialStatus === EEntityStatus.ACTIVE,
      });
      const saved = await em.save(CharacterEntity, entity);
      if (seriesId) {
        await this.seriesService.reconcileCounts(seriesId, em);
      }
      return saved;
    };

    return manager ? run(manager) : this.dataSource.transaction(run);
  }

  async create(
    dto: CreateCharacterReqDto,
    locale = 'en',
  ): Promise<CharacterDetailResDto> {
    const parsed = this.normalizeName(dto.name);
    const targetSlug = dto.slug?.trim() || parsed.slug;
    const seriesId = dto.seriesId ?? null;

    if (seriesId) {
      const seriesExists = await this.seriesRepo.findOne({
        where: { id: seriesId, deletedAt: IsNull() },
      });
      if (!seriesExists) {
        throw new NotFoundException(`Series #${seriesId} not found`);
      }
    }

    const slugConflict = await this.characterRepo.findOne({
      where: { slug: targetSlug, deletedAt: IsNull() },
    });
    if (slugConflict) {
      throw new ConflictException(`Slug "${targetSlug}" already exists`);
    }

    const dup = await this.characterRepo.findOne({
      where: {
        seriesId: seriesId ?? IsNull(),
        normalizedName: parsed.normalizedName,
        deletedAt: IsNull(),
      },
    });
    if (dup) {
      throw new ConflictException(
        `Character "${parsed.displayName}" already exists in this series`,
      );
    }

    const entity = this.characterRepo.create({
      seriesId,
      name: parsed.displayName,
      slug: targetSlug,
      normalizedName: parsed.normalizedName,
      unaccentedName: parsed.unaccentedName,
      avatarUrl: dto.avatarUrl ?? null,
      bannerUrl: dto.bannerUrl ?? null,
      translations: dto.translations ?? {},
      aliases: dto.aliases ?? [],
      safetyRating: dto.safetyRating,
      status: dto.status ?? EEntityStatus.ACTIVE,
      isOfficial: dto.isOfficial ?? true,
    });

    const saved = await this.characterRepo.save(entity);
    if (seriesId) {
      await this.seriesService.reconcileCounts(seriesId);
    }
    return this.findBySlug(saved.slug, locale);
  }

  async update(
    id: AutoIncrementID,
    dto: UpdateCharacterReqDto,
    locale = 'en',
  ): Promise<CharacterDetailResDto> {
    const char = await this.characterRepo.findOne({
      where: { id, deletedAt: IsNull() },
    });
    if (!char) {
      throw new NotFoundException(`Character #${id} not found`);
    }

    const oldSeriesId = char.seriesId ?? null;

    if (dto.seriesId !== undefined) {
      if (dto.seriesId) {
        const seriesExists = await this.seriesRepo.findOne({
          where: { id: dto.seriesId, deletedAt: IsNull() },
        });
        if (!seriesExists) {
          throw new NotFoundException(`Series #${dto.seriesId} not found`);
        }
      }
      char.seriesId = dto.seriesId;
    }

    if (dto.name !== undefined) {
      const parsed = this.normalizeName(dto.name);
      char.name = parsed.displayName;
      char.normalizedName = parsed.normalizedName;
      char.unaccentedName = parsed.unaccentedName;
    }

    if (dto.slug !== undefined && dto.slug.trim()) {
      const cleanSlug = dto.slug.trim();
      const slugConflict = await this.characterRepo.findOne({
        where: { slug: cleanSlug, deletedAt: IsNull() },
      });
      if (slugConflict && String(slugConflict.id) !== String(id)) {
        throw new ConflictException(`Slug "${cleanSlug}" already exists`);
      }
      char.slug = cleanSlug;
    }

    if (dto.avatarUrl !== undefined) char.avatarUrl = dto.avatarUrl || null;
    if (dto.bannerUrl !== undefined) char.bannerUrl = dto.bannerUrl || null;
    if (dto.translations !== undefined) char.translations = dto.translations;
    if (dto.aliases !== undefined) char.aliases = dto.aliases;
    if (dto.safetyRating !== undefined) char.safetyRating = dto.safetyRating;
    if (dto.status !== undefined) char.status = dto.status;
    if (dto.isOfficial !== undefined) char.isOfficial = dto.isOfficial;

    const saved = await this.characterRepo.save(char);
    if (oldSeriesId && String(oldSeriesId) !== String(saved.seriesId ?? '')) {
      await this.seriesService.reconcileCounts(oldSeriesId);
    }
    if (saved.seriesId) {
      await this.seriesService.reconcileCounts(saved.seriesId);
    }
    return this.findBySlug(saved.slug, locale);
  }

  async remove(id: AutoIncrementID): Promise<void> {
    const char = await this.characterRepo.findOne({
      where: { id, deletedAt: IsNull() },
    });
    if (!char) {
      throw new NotFoundException(`Character #${id} not found`);
    }
    await this.characterRepo.softDelete({ id });
    if (char.seriesId) {
      await this.seriesService.reconcileCounts(char.seriesId);
    }
  }

  async merge(
    sourceId: AutoIncrementID,
    targetId: AutoIncrementID,
  ): Promise<void> {
    if (String(sourceId) === String(targetId)) {
      throw new ConflictException('Cannot merge a character into itself');
    }

    await this.dataSource.transaction(async (em) => {
      const [source, target] = await Promise.all([
        em.findOne(CharacterEntity, {
          where: { id: sourceId, deletedAt: IsNull() },
        }),
        em.findOne(CharacterEntity, {
          where: { id: targetId, deletedAt: IsNull() },
        }),
      ]);
      if (!source || !target) {
        throw new NotFoundException('Source or target character not found');
      }

      // 1. Rewire post_characters avoiding duplicates
      await em.query(
        `DELETE FROM "post_characters" src
         USING "post_characters" tgt
         WHERE src."character_id" = $1
           AND tgt."character_id" = $2
           AND src."post_id" = tgt."post_id"`,
        [sourceId, targetId],
      );
      await em.query(
        `UPDATE "post_characters" SET "character_id" = $2 WHERE "character_id" = $1`,
        [sourceId, targetId],
      );

      // 2. Rewire posts.primary_character_id
      await em.query(
        `UPDATE "posts" SET "primary_character_id" = $2 WHERE "primary_character_id" = $1`,
        [sourceId, targetId],
      );

      // 3. Rewire cosplayer_characters avoiding (user_id, targetId) duplicates
      await em.query(
        `UPDATE "posts" p
         SET "cosplayer_character_id" = tgt."id"
         FROM "cosplayer_characters" src
         JOIN "cosplayer_characters" tgt
           ON tgt."user_id" = src."user_id" AND tgt."character_id" = $2
         WHERE src."character_id" = $1
           AND p."cosplayer_character_id" = src."id"`,
        [sourceId, targetId],
      );
      await em.query(
        `DELETE FROM "cosplayer_characters" src
         USING "cosplayer_characters" tgt
         WHERE src."character_id" = $1
           AND tgt."character_id" = $2
           AND src."user_id" = tgt."user_id"`,
        [sourceId, targetId],
      );
      await em.query(
        `UPDATE "cosplayer_characters" SET "character_id" = $2 WHERE "character_id" = $1`,
        [sourceId, targetId],
      );

      // 4. Transfer aliases
      target.aliases = Array.from(
        new Set([
          ...(target.aliases || []),
          source.name,
          ...(source.aliases || []),
        ]),
      );
      await em.save(CharacterEntity, target);

      source.status = EEntityStatus.MERGED;
      await em.save(CharacterEntity, source);
      await em.softDelete(CharacterEntity, { id: sourceId });

      await this.reconcileCounts(targetId, em);
      if (target.seriesId) {
        await this.seriesService.reconcileCounts(target.seriesId, em);
      }
      if (
        source.seriesId &&
        String(source.seriesId) !== String(target.seriesId ?? '')
      ) {
        await this.seriesService.reconcileCounts(source.seriesId, em);
      }
    });
  }

  async reconcileCounts(
    characterId?: AutoIncrementID | null,
    manager?: EntityManager,
  ): Promise<void> {
    const em = manager ?? this.dataSource.manager;
    if (!characterId) return;
    await em.query(
      `UPDATE "characters" c
       SET
         "posts_count" = COALESCE((
           SELECT COUNT(DISTINCT pc.post_id)::int
           FROM "post_characters" pc
           JOIN "posts" p ON p.id = pc.post_id
           WHERE pc.character_id = c.id
             AND p.deleted_at IS NULL
             AND p.status = 'published'
             AND p.is_public = true
         ), 0),
         "cosplayers_count" = COALESCE((
           SELECT COUNT(DISTINCT cc.user_id)::int
           FROM "cosplayer_characters" cc
           WHERE cc.character_id = c.id
         ), 0)
       WHERE c.id = $1`,
      [characterId],
    );
  }
}
