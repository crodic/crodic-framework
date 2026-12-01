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
import { CharacterEntity } from '../../character/entities/character.entity';
import {
  EEntityStatus,
  ESeriesMediaType,
  LocalizedContentMap,
} from '../constants/series.constant';
import {
  CreateSeriesReqDto,
  SeriesCharacterBriefDto,
  SeriesDetailResDto,
  SeriesSummaryResDto,
  UpdateSeriesReqDto,
} from '../dto/series.dto';
import { SeriesEntity } from '../entities/series.entity';

@Injectable()
export class SeriesService {
  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
    @InjectRepository(SeriesEntity)
    private readonly seriesRepo: Repository<SeriesEntity>,
    @InjectRepository(CharacterEntity)
    private readonly characterRepo: Repository<CharacterEntity>,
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
      slugifyAscii(displayName) || `series-${Date.now().toString(36)}`;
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

  toSummaryDto(series: SeriesEntity, locale = 'en'): SeriesSummaryResDto {
    return {
      id: series.id,
      slug: series.slug,
      name: series.name,
      translatedName: this.getLocalizedField(
        series.translations,
        locale,
        'name',
      ),
      shortSummary: this.getLocalizedField(
        series.translations,
        locale,
        'summary',
      ),
      mediaType: series.mediaType,
      posterUrl: series.posterUrl ?? null,
      bannerUrl: series.bannerUrl ?? null,
      safetyRating: series.safetyRating,
      status: series.status,
      isOfficial: series.isOfficial,
      charactersCount: Number(series.charactersCount || 0),
      postsCount: Number(series.postsCount || 0),
      createdAt: series.createdAt,
      updatedAt: series.updatedAt,
    };
  }

  async findAll(
    query: QueryParams,
    locale = 'en',
    publicOnly = true,
  ): Promise<Paginated<SeriesSummaryResDto>> {
    const qb = this.seriesRepo
      .createQueryBuilder('series')
      .where('series.deletedAt IS NULL');

    if (publicOnly) {
      qb.andWhere('series.status = :activeStatus', {
        activeStatus: EEntityStatus.ACTIVE,
      });
    }

    const paginated = await QueryBuilder.for(qb, query)
      .allowedFilters([
        'name',
        'slug',
        AllowedFilter.exact('mediaType'),
        AllowedFilter.exact('safetyRating'),
        AllowedFilter.exact('isOfficial'),
        AllowedFilter.exact('status'),
        AllowedFilter.callback('search', (builder, value) => {
          const term = Array.isArray(value) ? String(value[0]) : String(value);
          const clean = term.trim().toLowerCase();
          if (!clean) return;
          builder.andWhere(
            `(LOWER(series.name) LIKE :q OR LOWER(series.unaccentedName) LIKE :q OR LOWER(series.slug) LIKE :q OR LOWER(series.aliases::text) LIKE :q)`,
            { q: `%${clean}%` },
          );
        }),
      ])
      .allowedSorts([
        'name',
        'postsCount',
        'charactersCount',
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

  async findBySlug(slug: string, locale = 'en'): Promise<SeriesDetailResDto> {
    const decoded = decodeURIComponent(slug).trim();
    const series = await this.seriesRepo.findOne({
      where: { slug: decoded, deletedAt: IsNull() },
    });

    if (!series) {
      throw new NotFoundException(`Series "${slug}" not found`);
    }

    const characters = await this.characterRepo.find({
      where: {
        seriesId: series.id,
        status: EEntityStatus.ACTIVE,
        deletedAt: IsNull(),
      },
      order: { postsCount: 'DESC', name: 'ASC' },
      take: 100,
    });

    const charBriefs: SeriesCharacterBriefDto[] = characters.map((c) => ({
      id: c.id,
      slug: c.slug,
      name: c.name,
      translatedName: this.getLocalizedField(c.translations, locale, 'name'),
      avatarUrl: c.avatarUrl ?? null,
      postsCount: Number(c.postsCount || 0),
      cosplayersCount: Number(c.cosplayersCount || 0),
    }));

    return {
      ...this.toSummaryDto(series, locale),
      translations: series.translations || {},
      aliases: series.aliases || [],
      characters: charBriefs,
    };
  }

  async findById(
    id: AutoIncrementID,
    locale = 'en',
  ): Promise<SeriesDetailResDto> {
    const series = await this.seriesRepo.findOne({
      where: { id, deletedAt: IsNull() },
    });
    if (!series) {
      throw new NotFoundException(`Series #${id} not found`);
    }
    return this.findBySlug(series.slug, locale);
  }

  async resolveOrCreateSeries(
    rawName: string,
    manager?: EntityManager,
    initialStatus: EEntityStatus = EEntityStatus.PENDING,
  ): Promise<SeriesEntity | null> {
    const trimmed = rawName?.trim();
    if (!trimmed || trimmed.toLowerCase() === 'original') {
      return null;
    }

    const parsed = this.normalizeName(trimmed);
    const run = async (em: EntityManager): Promise<SeriesEntity> => {
      const existing = await em.findOne(SeriesEntity, {
        where: { normalizedName: parsed.normalizedName, deletedAt: IsNull() },
      });
      if (existing) return existing;

      // Also check aliases JSONB
      const byAlias = await em
        .createQueryBuilder(SeriesEntity, 's')
        .where('s.deletedAt IS NULL')
        .andWhere('s.aliases @> :aliasJson::jsonb', {
          aliasJson: JSON.stringify([parsed.displayName]),
        })
        .getOne();
      if (byAlias) return byAlias;

      let uniqueSlug = parsed.slug;
      const slugConflict = await em.findOne(SeriesEntity, {
        where: { slug: uniqueSlug, deletedAt: IsNull() },
      });
      if (slugConflict) {
        uniqueSlug = `${parsed.slug}-${Date.now().toString(36).slice(-4)}`;
      }

      const entity = em.create(SeriesEntity, {
        slug: uniqueSlug,
        name: parsed.displayName,
        normalizedName: parsed.normalizedName,
        unaccentedName: parsed.unaccentedName,
        mediaType: ESeriesMediaType.OTHER,
        status: initialStatus,
        isOfficial: initialStatus === EEntityStatus.ACTIVE,
      });
      return em.save(SeriesEntity, entity);
    };

    return manager ? run(manager) : this.dataSource.transaction(run);
  }

  async create(
    dto: CreateSeriesReqDto,
    locale = 'en',
  ): Promise<SeriesDetailResDto> {
    const parsed = this.normalizeName(dto.name);
    const targetSlug = dto.slug?.trim() || parsed.slug;

    const existing = await this.seriesRepo.findOne({
      where: [
        { normalizedName: parsed.normalizedName, deletedAt: IsNull() },
        { slug: targetSlug, deletedAt: IsNull() },
      ],
    });
    if (existing) {
      throw new ConflictException(
        `Series "${parsed.displayName}" or slug "${targetSlug}" already exists`,
      );
    }

    const entity = this.seriesRepo.create({
      name: parsed.displayName,
      slug: targetSlug,
      normalizedName: parsed.normalizedName,
      unaccentedName: parsed.unaccentedName,
      mediaType: dto.mediaType ?? ESeriesMediaType.OTHER,
      posterUrl: dto.posterUrl ?? null,
      bannerUrl: dto.bannerUrl ?? null,
      translations: dto.translations ?? {},
      aliases: dto.aliases ?? [],
      safetyRating: dto.safetyRating,
      status: dto.status ?? EEntityStatus.ACTIVE,
      isOfficial: dto.isOfficial ?? true,
    });

    const saved = await this.seriesRepo.save(entity);
    return this.findBySlug(saved.slug, locale);
  }

  async update(
    id: AutoIncrementID,
    dto: UpdateSeriesReqDto,
    locale = 'en',
  ): Promise<SeriesDetailResDto> {
    const series = await this.seriesRepo.findOne({
      where: { id, deletedAt: IsNull() },
    });
    if (!series) {
      throw new NotFoundException(`Series #${id} not found`);
    }

    if (dto.name !== undefined) {
      const parsed = this.normalizeName(dto.name);
      const conflict = await this.seriesRepo.findOne({
        where: { normalizedName: parsed.normalizedName, deletedAt: IsNull() },
      });
      if (conflict && String(conflict.id) !== String(id)) {
        throw new ConflictException(
          `Series "${parsed.displayName}" already exists`,
        );
      }
      series.name = parsed.displayName;
      series.normalizedName = parsed.normalizedName;
      series.unaccentedName = parsed.unaccentedName;
    }

    if (dto.slug !== undefined && dto.slug.trim()) {
      const cleanSlug = dto.slug.trim();
      const slugConflict = await this.seriesRepo.findOne({
        where: { slug: cleanSlug, deletedAt: IsNull() },
      });
      if (slugConflict && String(slugConflict.id) !== String(id)) {
        throw new ConflictException(`Slug "${cleanSlug}" already exists`);
      }
      series.slug = cleanSlug;
    }

    if (dto.mediaType !== undefined) series.mediaType = dto.mediaType;
    if (dto.posterUrl !== undefined) series.posterUrl = dto.posterUrl || null;
    if (dto.bannerUrl !== undefined) series.bannerUrl = dto.bannerUrl || null;
    if (dto.translations !== undefined) series.translations = dto.translations;
    if (dto.aliases !== undefined) series.aliases = dto.aliases;
    if (dto.safetyRating !== undefined) series.safetyRating = dto.safetyRating;
    if (dto.status !== undefined) series.status = dto.status;
    if (dto.isOfficial !== undefined) series.isOfficial = dto.isOfficial;

    const saved = await this.seriesRepo.save(series);
    return this.findBySlug(saved.slug, locale);
  }

  async remove(id: AutoIncrementID): Promise<void> {
    const series = await this.seriesRepo.findOne({
      where: { id, deletedAt: IsNull() },
    });
    if (!series) {
      throw new NotFoundException(`Series #${id} not found`);
    }
    await this.seriesRepo.softDelete({ id });
  }

  async merge(
    sourceId: AutoIncrementID,
    targetId: AutoIncrementID,
  ): Promise<void> {
    if (String(sourceId) === String(targetId)) {
      throw new ConflictException('Cannot merge a series into itself');
    }

    await this.dataSource.transaction(async (em) => {
      const [source, target] = await Promise.all([
        em.findOne(SeriesEntity, {
          where: { id: sourceId, deletedAt: IsNull() },
        }),
        em.findOne(SeriesEntity, {
          where: { id: targetId, deletedAt: IsNull() },
        }),
      ]);
      if (!source || !target) {
        throw new NotFoundException('Source or target series not found');
      }

      // Rewire posts
      await em.query(
        `UPDATE "posts" SET "series_id" = $2 WHERE "series_id" = $1`,
        [sourceId, targetId],
      );

      // Rewire characters (avoid duplicate normalized_name conflict)
      await em.query(
        `UPDATE "characters" c
         SET "series_id" = $2
         WHERE c."series_id" = $1
           AND NOT EXISTS (
             SELECT 1 FROM "characters" ex
             WHERE ex."series_id" = $2
               AND ex."normalized_name" = c."normalized_name"
               AND ex."deleted_at" IS NULL
           )`,
        [sourceId, targetId],
      );

      // Transfer source name into target aliases
      const mergedAliases = Array.from(
        new Set([
          ...(target.aliases || []),
          source.name,
          ...(source.aliases || []),
        ]),
      );
      target.aliases = mergedAliases;
      await em.save(SeriesEntity, target);

      source.status = EEntityStatus.MERGED;
      await em.save(SeriesEntity, source);
      await em.softDelete(SeriesEntity, { id: sourceId });

      await this.reconcileCounts(targetId, em);
    });
  }

  async reconcileCounts(
    seriesId?: AutoIncrementID | null,
    manager?: EntityManager,
  ): Promise<void> {
    const em = manager ?? this.dataSource.manager;
    if (seriesId) {
      await em.query(
        `UPDATE "series" s
         SET
           "characters_count" = COALESCE((
             SELECT COUNT(*)::int FROM "characters" c
             WHERE c.series_id = s.id AND c.deleted_at IS NULL
           ), 0),
           "posts_count" = COALESCE((
             SELECT COUNT(*)::int FROM "posts" p
             WHERE p.series_id = s.id AND p.deleted_at IS NULL AND p.status = 'published' AND p.is_public = true
           ), 0)
         WHERE s.id = $1`,
        [seriesId],
      );
    }
  }
}
