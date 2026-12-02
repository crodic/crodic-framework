import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { AutoIncrementID } from '../../../common/types/common.type';
import { KOSUME_DEFAULT_FRAME_SVGS } from '../constants/cosplayer-frame-svgs.constant';
import {
  AVATAR_FRAMES,
  COSPLAYER_LEVEL_TIERS,
} from '../constants/cosplayer-level.constant';
import { SettingEntity } from '../../settings/entities/setting.entity';
import { AvatarFrameEntity } from '../entities/avatar-frame.entity';
import { CosplayerExpLogEntity } from '../entities/cosplayer-exp-log.entity';
import { CosplayerLevelConfigEntity } from '../entities/cosplayer-level-config.entity';
import { CosplayerProfileEntity } from '../entities/cosplayer-profile.entity';
import { UserAvatarFrameEntity } from '../entities/user-avatar-frame.entity';

export interface AwardExpInput {
  userId: AutoIncrementID;
  action: string;
  points: number;
  idempotencyKey: string;
  referenceId?: string | null;
  dailyCapCount?: number;
  dailyCapPoints?: number;
  metadata?: Record<string, unknown>;
}

@Injectable()
export class CosplayerLevelService {
  constructor(
    @InjectRepository(CosplayerExpLogEntity)
    private readonly expLogRepo: Repository<CosplayerExpLogEntity>,
    @InjectRepository(CosplayerProfileEntity)
    private readonly profileRepo: Repository<CosplayerProfileEntity>,
    private readonly dataSource: DataSource,
    @Optional()
    @InjectRepository(CosplayerLevelConfigEntity)
    private readonly levelConfigRepo?: Repository<CosplayerLevelConfigEntity>,
    @Optional()
    @InjectRepository(AvatarFrameEntity)
    private readonly avatarFrameRepo?: Repository<AvatarFrameEntity>,
    @Optional()
    @InjectRepository(UserAvatarFrameEntity)
    private readonly userFrameRepo?: Repository<UserAvatarFrameEntity>,
    @Optional()
    @InjectRepository(SettingEntity)
    private readonly settingRepo?: Repository<SettingEntity>,
  ) {}

  async awardExp(
    input: AwardExpInput,
    manager?: EntityManager,
  ): Promise<boolean> {
    if (!input.userId || input.points <= 0) return false;

    const run = async (em: EntityManager): Promise<boolean> => {
      const profile = await em.findOne(CosplayerProfileEntity, {
        where: { userId: input.userId },
      });
      if (!profile) return false;

      const existing = await em.findOne(CosplayerExpLogEntity, {
        where: { idempotencyKey: input.idempotencyKey },
      });
      if (existing) {
        if (existing.revoked) {
          existing.revoked = false;
          existing.revokedAt = null;
          await em.save(CosplayerExpLogEntity, existing);
          await this.recomputeProfileLevel(input.userId, em);
          return true;
        }
        return false;
      }

      if (input.dailyCapCount || input.dailyCapPoints) {
        const startOfDay = new Date();
        startOfDay.setUTCHours(0, 0, 0, 0);

        const dailyStats = await em
          .createQueryBuilder(CosplayerExpLogEntity, 'log')
          .select('COUNT(log.id)', 'cnt')
          .addSelect('COALESCE(SUM(log.points), 0)', 'totalPoints')
          .where('log.userId = :userId', { userId: input.userId })
          .andWhere('log.action = :action', { action: input.action })
          .andWhere('log.revoked = false')
          .andWhere('log.createdAt >= :startOfDay', { startOfDay })
          .getRawOne<{ cnt: string; totalPoints: string }>();

        const cnt = Number(dailyStats?.cnt ?? 0);
        const totalPoints = Number(dailyStats?.totalPoints ?? 0);

        if (input.dailyCapCount && cnt >= input.dailyCapCount) {
          return false;
        }
        if (
          input.dailyCapPoints &&
          totalPoints + input.points > input.dailyCapPoints
        ) {
          return false;
        }
      }

      await em
        .createQueryBuilder()
        .insert()
        .into(CosplayerExpLogEntity)
        .values({
          userId: input.userId,
          action: input.action,
          points: input.points,
          idempotencyKey: input.idempotencyKey,
          referenceId: input.referenceId ?? null,
          revoked: false,
          metadata: (input.metadata ?? {}) as any,
        })
        .orIgnore()
        .execute();

      await this.recomputeProfileLevel(input.userId, em);
      return true;
    };

    return manager ? run(manager) : this.dataSource.transaction(run);
  }

  async revokeByReference(
    action: string,
    referenceId: string,
    manager?: EntityManager,
  ): Promise<void> {
    if (!referenceId) return;

    const run = async (em: EntityManager): Promise<void> => {
      const logs = await em.find(CosplayerExpLogEntity, {
        where: { action, referenceId, revoked: false },
      });
      if (!logs.length) return;

      const userIds = new Set<AutoIncrementID>();
      const now = new Date();
      for (const log of logs) {
        log.revoked = true;
        log.revokedAt = now;
        userIds.add(log.userId);
      }
      await em.save(CosplayerExpLogEntity, logs);

      for (const uid of userIds) {
        await this.recomputeProfileLevel(uid, em);
      }
    };

    if (manager) {
      await run(manager);
    } else {
      await this.dataSource.transaction(run);
    }
  }

  async recomputeProfileLevel(
    userId: AutoIncrementID,
    manager?: EntityManager,
  ): Promise<{ exp: number; level: number }> {
    const em = manager ?? this.dataSource.manager;
    const raw = await em
      .createQueryBuilder(CosplayerExpLogEntity, 'log')
      .select('COALESCE(SUM(log.points), 0)', 'totalExp')
      .where('log.userId = :userId', { userId })
      .andWhere('log.revoked = false')
      .getRawOne<{ totalExp: string }>();

    const exp = Math.max(0, Number(raw?.totalExp ?? 0));
    const { tiers, frames } = await this.getDynamicLevelConfig(em);
    const level = this.computeLevelFromTiers(exp, tiers);

    const profile = await em.findOne(CosplayerProfileEntity, {
      where: { userId },
    });
    if (!profile) {
      return { exp, level };
    }

    let equippedFrameCode = profile.equippedFrameCode ?? null;
    let equippedFrameId: AutoIncrementID | null =
      profile.equippedFrameId ?? null;
    if (equippedFrameId || equippedFrameCode) {
      const frame = frames.find(
        (f) =>
          (equippedFrameId && f.id === equippedFrameId) ||
          (equippedFrameCode && f.code === equippedFrameCode),
      );
      const grantedMap = await this.getUserGrantedFrameMap(userId, em);
      const isGranted = frame
        ? grantedMap.has(frame.code) || grantedMap.has(frame.id)
        : false;
      const isUnlockedByLevel =
        frame?.minLevel !== null &&
        frame?.minLevel !== undefined &&
        level >= frame.minLevel;
      if (!frame || !frame.isActive || (!isUnlockedByLevel && !isGranted)) {
        equippedFrameCode = null;
        equippedFrameId = null;
      } else {
        equippedFrameCode = frame.code;
        equippedFrameId = frame.id as AutoIncrementID;
      }
    }

    await em.update(
      CosplayerProfileEntity,
      { userId },
      { exp, level, equippedFrameCode, equippedFrameId },
    );

    return { exp, level };
  }

  private async getUserGrantedFrameMap(
    userId: AutoIncrementID,
    manager?: EntityManager,
  ): Promise<Map<string, { source: string; expiresAt: Date | null }>> {
    const rows = manager
      ? await manager
          .find(UserAvatarFrameEntity, { where: { userId } })
          .catch(() => [])
      : this.userFrameRepo
        ? await this.userFrameRepo.find({ where: { userId } }).catch(() => [])
        : [];
    const now = Date.now();
    const map = new Map<string, { source: string; expiresAt: Date | null }>();
    for (const row of rows) {
      if (!row.expiresAt || row.expiresAt.getTime() > now) {
        map.set(row.frameCode, {
          source: row.source,
          expiresAt: row.expiresAt ?? null,
        });
      }
    }
    return map;
  }

  private computeLevelFromTiers(
    exp: number,
    tiers: Array<{ level: number; minExp: number }>,
  ): number {
    const safeExp = Math.max(0, Math.floor(exp));
    let resolvedLevel = 1;
    for (const tier of tiers) {
      if (safeExp >= tier.minExp) {
        resolvedLevel = tier.level;
      }
    }
    return resolvedLevel;
  }

  private async getDynamicLevelConfig(manager?: EntityManager) {
    let maxLevel = 10;
    if (manager) {
      const setting = await manager
        .findOne(SettingEntity, { where: { key: 'cosplayer_max_level' } })
        .catch(() => null);
      if (setting && typeof setting.value === 'number') {
        maxLevel = Math.min(50, Math.max(1, Math.floor(setting.value)));
      }
    } else if (this.settingRepo) {
      const setting = await this.settingRepo
        .findOne({ where: { key: 'cosplayer_max_level' } })
        .catch(() => null);
      if (setting && typeof setting.value === 'number') {
        maxLevel = Math.min(50, Math.max(1, Math.floor(setting.value)));
      }
    }

    const levelRows = manager
      ? await manager
          .find(CosplayerLevelConfigEntity, { order: { level: 'ASC' } })
          .catch(() => [])
      : this.levelConfigRepo
        ? await this.levelConfigRepo
            .find({ order: { level: 'ASC' } })
            .catch(() => [])
        : [];

    const frameRows = manager
      ? await manager
          .find(AvatarFrameEntity, {
            order: { sortOrder: 'ASC', id: 'ASC' },
          })
          .catch(() => [])
      : this.avatarFrameRepo
        ? await this.avatarFrameRepo
            .find({ order: { sortOrder: 'ASC', id: 'ASC' } })
            .catch(() => [])
        : [];

    const frameIdByCode = new Map(frameRows.map((f) => [f.code, f.id]));
    const frameCodeById = new Map(frameRows.map((f) => [f.id, f.code]));

    const tiers =
      levelRows.length > 0
        ? levelRows
            .filter((r) => r.level >= 1 && r.level <= maxLevel)
            .map((r) => {
              const resolvedFrameId =
                r.frameId ??
                (r.frameCode ? (frameIdByCode.get(r.frameCode) ?? null) : null);
              const resolvedFrameCode =
                (resolvedFrameId
                  ? (frameCodeById.get(resolvedFrameId) ?? r.frameCode)
                  : r.frameCode) ?? null;
              return {
                level: Number(r.level),
                minExp: Number(r.minExp),
                title: r.title,
                titleKey: r.titleKey ?? null,
                frameId: resolvedFrameId,
                frameCode: resolvedFrameCode,
              };
            })
        : COSPLAYER_LEVEL_TIERS.filter((t) => t.level <= maxLevel).map((t) => {
            const fallbackFrame = AVATAR_FRAMES.find(
              (f) => f.minLevel === t.level,
            );
            const fallbackCode = fallbackFrame?.code ?? null;
            return {
              level: t.level,
              minExp: t.minExp,
              title: t.titleKey,
              titleKey: t.titleKey,
              frameId: fallbackCode
                ? (frameIdByCode.get(fallbackCode) ?? null)
                : null,
              frameCode: fallbackCode,
            };
          });

    const frameMinLevelById = new Map<string, number>();
    const frameMinLevelByCode = new Map<string, number>();
    for (const tier of tiers) {
      if (tier.frameId && !frameMinLevelById.has(tier.frameId)) {
        frameMinLevelById.set(tier.frameId, tier.level);
      }
      if (tier.frameCode && !frameMinLevelByCode.has(tier.frameCode)) {
        frameMinLevelByCode.set(tier.frameCode, tier.level);
      }
    }

    const frames =
      frameRows.length > 0
        ? frameRows.map((f) => ({
            id: f.id,
            code: f.code,
            name: f.name,
            nameKey: f.nameKey ?? null,
            svgPreset: f.svgPreset ?? null,
            svgCode:
              f.svgCode ??
              KOSUME_DEFAULT_FRAME_SVGS[f.svgPreset || f.code] ??
              null,
            imageUrl: f.imageUrl ?? null,
            isAnimated: f.isAnimated,
            scaleRatio: Number(f.scaleRatio ?? 1.3),
            isActive: f.isActive,
            sortOrder: f.sortOrder,
            minLevel:
              frameMinLevelById.get(f.id) ??
              frameMinLevelByCode.get(f.code) ??
              null,
          }))
        : AVATAR_FRAMES.map((f, idx) => ({
            id: String(idx + 1),
            code: f.code,
            name: f.nameKey,
            nameKey: f.nameKey,
            svgPreset: f.code,
            svgCode: KOSUME_DEFAULT_FRAME_SVGS[f.code] ?? null,
            imageUrl: null as string | null,
            isAnimated: f.isAnimated,
            scaleRatio: f.scaleRatio,
            isActive: true,
            sortOrder: idx + 1,
            minLevel: frameMinLevelByCode.get(f.code) ?? f.minLevel,
          }));

    return { maxLevel, tiers, frames };
  }

  async getMyLevelSummary(userId: AutoIncrementID) {
    const profile = await this.profileRepo.findOne({ where: { userId } });
    if (!profile) {
      throw new NotFoundException('Cosplayer profile not found');
    }

    const [{ maxLevel, tiers, frames }, grantedMap] = await Promise.all([
      this.getDynamicLevelConfig(),
      this.getUserGrantedFrameMap(userId),
    ]);
    const exp = Number(profile.exp ?? 0);
    const level = Math.min(maxLevel, Number(profile.level ?? 1));
    const currentTier = tiers.find((t) => t.level === level);
    const nextTier = tiers.find((t) => t.level === level + 1);
    const currentLevelExp = currentTier?.minExp ?? 0;
    const nextLevelExp = nextTier ? nextTier.minExp : null;
    const equippedFrameCode = profile.equippedFrameCode ?? null;

    let progressPercent = 100;
    if (nextLevelExp !== null && nextLevelExp > currentLevelExp) {
      progressPercent = Math.min(
        100,
        Math.max(
          0,
          Math.round(
            ((exp - currentLevelExp) / (nextLevelExp - currentLevelExp)) * 100,
          ),
        ),
      );
    }

    return {
      level,
      maxLevel,
      exp,
      title: currentTier?.title ?? 'Tân Binh',
      titleKey: currentTier?.titleKey ?? 'novice',
      currentLevelExp,
      nextLevelExp,
      progressPercent,
      equippedFrameCode,
      tiers,
      frames: frames
        .filter(
          (f) => f.isActive && (f.minLevel !== null || grantedMap.has(f.code)),
        )
        .map((frame) => {
          const grant = grantedMap.get(frame.code);
          const unlockedByLevel =
            frame.minLevel !== null && level >= frame.minLevel;
          return {
            ...frame,
            unlocked: unlockedByLevel || Boolean(grant),
            granted: Boolean(grant),
            grantSource: grant?.source ?? null,
            expiresAt: grant?.expiresAt ?? null,
            equipped: equippedFrameCode === frame.code,
          };
        }),
    };
  }

  async equipFrame(userId: AutoIncrementID, frameCode: string | null) {
    const profile = await this.profileRepo.findOne({ where: { userId } });
    if (!profile) {
      throw new NotFoundException('Cosplayer profile not found');
    }

    let resolvedFrameCode: string | null = null;
    let resolvedFrameId: AutoIncrementID | null = null;

    if (frameCode) {
      const [{ frames }, grantedMap] = await Promise.all([
        this.getDynamicLevelConfig(),
        this.getUserGrantedFrameMap(userId),
      ]);
      const frame = frames.find(
        (f) => (f.code === frameCode || f.id === frameCode) && f.isActive,
      );
      if (!frame) {
        throw new NotFoundException(`Avatar frame "${frameCode}" not found`);
      }
      const isGranted = grantedMap.has(frame.code) || grantedMap.has(frame.id);
      const isUnlockedByLevel =
        frame.minLevel !== null && Number(profile.level ?? 1) >= frame.minLevel;
      if (!isUnlockedByLevel && !isGranted) {
        throw new ForbiddenException(
          frame.minLevel !== null
            ? `Requires Cosplayer Level ${frame.minLevel} to equip this frame`
            : `Avatar frame "${frameCode}" is not unlocked for this user`,
        );
      }
      resolvedFrameCode = frame.code;
      resolvedFrameId = frame.id as AutoIncrementID;
    }

    await this.profileRepo.update(
      { userId },
      {
        equippedFrameCode: resolvedFrameCode,
        equippedFrameId: resolvedFrameId,
      },
    );

    return this.getMyLevelSummary(userId);
  }

  async getMyExpLogs(userId: AutoIncrementID, limit = 30) {
    return this.expLogRepo.find({
      where: { userId },
      order: { createdAt: 'DESC' },
      take: Math.min(Math.max(limit, 1), 100),
    });
  }

  async adminAdjustExpOrLevel(
    userId: AutoIncrementID,
    input: {
      addExp?: number;
      setLevel?: number;
      reason?: string;
      adminUserId?: AutoIncrementID;
    },
  ) {
    await this.dataSource.transaction(async (em) => {
      const profile = await em.findOne(CosplayerProfileEntity, {
        where: { userId },
      });
      if (!profile) {
        throw new NotFoundException('Cosplayer profile not found');
      }

      const { maxLevel, tiers } = await this.getDynamicLevelConfig(em);
      const currentExp = Math.max(0, Number(profile.exp ?? 0));
      let delta = 0;

      if (
        typeof input.setLevel === 'number' &&
        Number.isFinite(input.setLevel)
      ) {
        const clampedLevel = Math.min(
          maxLevel,
          Math.max(1, Math.floor(input.setLevel)),
        );
        const targetTier = tiers.find((t) => t.level === clampedLevel);
        const targetMinExp = targetTier?.minExp ?? 0;
        delta = targetMinExp - currentExp;
      } else if (
        typeof input.addExp === 'number' &&
        Number.isFinite(input.addExp)
      ) {
        delta = Math.trunc(input.addExp);
        if (currentExp + delta < 0) {
          delta = -currentExp;
        }
      }

      if (delta !== 0) {
        const uniqueSuffix = `${Date.now()}:${Math.random().toString(36).slice(2, 8)}`;
        const log = em.create(CosplayerExpLogEntity, {
          userId,
          action: 'admin_adjust',
          points: delta,
          idempotencyKey: `admin_adjust:${userId}:${uniqueSuffix}`,
          referenceId: input.adminUserId ? String(input.adminUserId) : null,
          revoked: false,
          metadata: {
            adminUserId: input.adminUserId ?? null,
            reason: input.reason ?? null,
            setLevel: input.setLevel ?? null,
            addExp: input.addExp ?? null,
          },
        });
        await em.save(CosplayerExpLogEntity, log);
        await this.recomputeProfileLevel(userId, em);
      }
    });

    return this.getMyLevelSummary(userId);
  }

  async getAdminLevelAndFrameConfig() {
    const { maxLevel, tiers, frames } = await this.getDynamicLevelConfig();
    return {
      maxLevel,
      levels: tiers,
      frames,
    };
  }

  async updateAdminLevelConfig(input: {
    maxLevel: number;
    levels: Array<{
      level: number;
      minExp: number;
      title: string;
      titleKey?: string | null;
      frameId?: string | null;
      frameCode?: string | null;
    }>;
  }) {
    const maxLevel = Math.min(50, Math.max(1, Math.floor(input.maxLevel)));

    await this.dataSource.transaction(async (em) => {
      const existingSetting = await em.findOne(SettingEntity, {
        where: { key: 'cosplayer_max_level' },
      });
      if (existingSetting) {
        existingSetting.value = maxLevel;
        await em.save(SettingEntity, existingSetting);
      } else {
        await em.save(
          SettingEntity,
          em.create(SettingEntity, {
            key: 'cosplayer_max_level',
            value: maxLevel,
          }),
        );
      }

      const allFrames = await em.find(AvatarFrameEntity);
      const frameById = new Map<string, AvatarFrameEntity>(
        allFrames.map((f) => [f.id, f]),
      );
      const frameByCode = new Map<string, AvatarFrameEntity>(
        allFrames.map((f) => [f.code, f]),
      );

      const resolveFramePair = (item?: {
        frameId?: string | null;
        frameCode?: string | null;
      }):
        | { frameId: AutoIncrementID | null; frameCode: string | null }
        | undefined => {
        if (!item) return undefined;
        if (item.frameId === undefined && item.frameCode === undefined) {
          return undefined;
        }
        if (item.frameId) {
          const found = frameById.get(item.frameId);
          return found
            ? { frameId: found.id, frameCode: found.code }
            : { frameId: null, frameCode: item.frameCode ?? null };
        }
        if (item.frameCode) {
          const found = frameByCode.get(item.frameCode);
          return found
            ? { frameId: found.id, frameCode: found.code }
            : { frameId: null, frameCode: item.frameCode };
        }
        return { frameId: null, frameCode: null };
      };

      const inputMap = new Map(input.levels.map((l) => [l.level, l]));
      let prevMinExp = -1;
      for (let lvl = 1; lvl <= maxLevel; lvl++) {
        const item = inputMap.get(lvl);
        const minExp = item
          ? Math.max(0, Math.floor(item.minExp))
          : prevMinExp < 0
            ? 0
            : Math.round(prevMinExp * 1.45 + 500);

        if (lvl === 1 && minExp !== 0) {
          throw new BadRequestException('Level 1 minExp must be 0');
        }
        if (minExp <= prevMinExp && lvl > 1) {
          throw new BadRequestException(
            `Level ${lvl} minExp (${minExp}) must be greater than Level ${lvl - 1} minExp (${prevMinExp})`,
          );
        }
        prevMinExp = minExp;

        const resolvedPair = resolveFramePair(item);
        const existingRow = await em.findOne(CosplayerLevelConfigEntity, {
          where: { level: lvl },
        });
        if (existingRow) {
          existingRow.minExp = minExp;
          if (item?.title) existingRow.title = item.title.trim();
          if (item && item.titleKey !== undefined) {
            existingRow.titleKey = item.titleKey;
          }
          if (resolvedPair !== undefined) {
            existingRow.frameId = resolvedPair.frameId;
            existingRow.frameCode = resolvedPair.frameCode;
          }
          await em.save(CosplayerLevelConfigEntity, existingRow);
        } else {
          await em.save(
            CosplayerLevelConfigEntity,
            em.create(CosplayerLevelConfigEntity, {
              level: lvl,
              minExp,
              title: item?.title?.trim() || `Level ${lvl}`,
              titleKey: item?.titleKey ?? null,
              frameId: resolvedPair?.frameId ?? null,
              frameCode: resolvedPair?.frameCode ?? null,
            }),
          );
        }
      }
    });

    return this.getAdminLevelAndFrameConfig();
  }

  async createAvatarFrame(dto: {
    code: string;
    name: string;
    svgPreset?: string | null;
    svgCode?: string | null;
    imageUrl?: string | null;
    isAnimated?: boolean;
    scaleRatio?: number;
    isActive?: boolean;
    sortOrder?: number;
  }) {
    if (!this.avatarFrameRepo) {
      throw new BadRequestException('AvatarFrame repository not available');
    }
    const cleanCode = dto.code.trim().toLowerCase();
    const exists = await this.avatarFrameRepo.findOne({
      where: { code: cleanCode },
    });
    if (exists) {
      throw new ConflictException(`Frame code "${cleanCode}" already exists`);
    }

    const frame = this.avatarFrameRepo.create({
      code: cleanCode,
      name: dto.name.trim(),
      nameKey: null,
      svgPreset: dto.svgPreset ?? null,
      svgCode: dto.svgCode?.trim() || null,
      imageUrl: dto.imageUrl ?? null,
      isAnimated: dto.isAnimated ?? false,
      scaleRatio: dto.scaleRatio ?? 1.3,
      isActive: dto.isActive ?? true,
      sortOrder: dto.sortOrder ?? 100,
    });
    return this.avatarFrameRepo.save(frame);
  }

  async updateAvatarFrame(
    id: AutoIncrementID,
    dto: {
      name?: string;
      svgPreset?: string | null;
      svgCode?: string | null;
      imageUrl?: string | null;
      isAnimated?: boolean;
      scaleRatio?: number;
      isActive?: boolean;
      sortOrder?: number;
    },
  ) {
    if (!this.avatarFrameRepo) {
      throw new BadRequestException('AvatarFrame repository not available');
    }
    const frame = await this.avatarFrameRepo.findOne({ where: { id } });
    if (!frame) {
      throw new NotFoundException(`Avatar frame #${id} not found`);
    }
    if (dto.name !== undefined) frame.name = dto.name.trim();
    if (dto.svgPreset !== undefined) frame.svgPreset = dto.svgPreset;
    if (dto.svgCode !== undefined) {
      frame.svgCode = dto.svgCode ? dto.svgCode.trim() : null;
    }
    if (dto.imageUrl !== undefined) frame.imageUrl = dto.imageUrl;
    if (dto.isAnimated !== undefined) frame.isAnimated = dto.isAnimated;
    if (dto.scaleRatio !== undefined) frame.scaleRatio = dto.scaleRatio;
    if (dto.isActive !== undefined) frame.isActive = dto.isActive;
    if (dto.sortOrder !== undefined) frame.sortOrder = dto.sortOrder;
    return this.avatarFrameRepo.save(frame);
  }

  async deleteAvatarFrame(id: AutoIncrementID) {
    if (!this.avatarFrameRepo) {
      throw new BadRequestException('AvatarFrame repository not available');
    }
    const frame = await this.avatarFrameRepo.findOne({ where: { id } });
    if (!frame) {
      throw new NotFoundException(`Avatar frame #${id} not found`);
    }
    await this.dataSource.transaction(async (em) => {
      await em.update(
        CosplayerLevelConfigEntity,
        { frameId: frame.id },
        { frameId: null, frameCode: null },
      );
      await em.update(
        CosplayerLevelConfigEntity,
        { frameCode: frame.code },
        { frameId: null, frameCode: null },
      );
      await em.update(
        CosplayerProfileEntity,
        { equippedFrameId: frame.id },
        { equippedFrameId: null, equippedFrameCode: null },
      );
      await em.update(
        CosplayerProfileEntity,
        { equippedFrameCode: frame.code },
        { equippedFrameId: null, equippedFrameCode: null },
      );
      await em.delete(AvatarFrameEntity, { id });
    });
    return { deleted: true };
  }

  async getUserGrantedFrames(userId: AutoIncrementID) {
    if (!this.userFrameRepo) return [];
    return this.userFrameRepo.find({
      where: { userId },
      order: { createdAt: 'DESC' },
    });
  }

  async grantFrameToUser(
    userId: AutoIncrementID,
    dto: {
      frameId?: string | null;
      frameCode?: string | null;
      source?: string;
      sourceRefId?: string | null;
      note?: string | null;
      expiresAt?: string | null;
    },
  ) {
    if (!this.userFrameRepo || !this.avatarFrameRepo) {
      throw new BadRequestException('Frame repository not available');
    }
    const cleanCode = dto.frameCode?.trim().toLowerCase();
    const frame = dto.frameId
      ? await this.avatarFrameRepo.findOne({
          where: { id: dto.frameId as AutoIncrementID },
        })
      : cleanCode
        ? await this.avatarFrameRepo.findOne({ where: { code: cleanCode } })
        : null;
    if (!frame) {
      throw new NotFoundException(
        `Avatar frame "${dto.frameId || cleanCode || ''}" not found`,
      );
    }

    const existing =
      (await this.userFrameRepo.findOne({
        where: { userId, frameId: frame.id },
      })) ||
      (await this.userFrameRepo.findOne({
        where: { userId, frameCode: frame.code },
      }));
    const expiresAt = dto.expiresAt ? new Date(dto.expiresAt) : null;
    if (existing) {
      existing.frameId = frame.id;
      existing.frameCode = frame.code;
      existing.source = dto.source || existing.source || 'admin';
      existing.sourceRefId = dto.sourceRefId ?? existing.sourceRefId;
      existing.note = dto.note ?? existing.note;
      existing.expiresAt = expiresAt;
      return this.userFrameRepo.save(existing);
    }

    const created = this.userFrameRepo.create({
      userId,
      frameId: frame.id,
      frameCode: frame.code,
      source: dto.source || 'admin',
      sourceRefId: dto.sourceRefId ?? null,
      note: dto.note ?? null,
      expiresAt,
    });
    return this.userFrameRepo.save(created);
  }

  async revokeFrameFromUser(userId: AutoIncrementID, frameIdentifier: string) {
    if (!this.userFrameRepo) {
      throw new BadRequestException('Frame repository not available');
    }
    const clean = frameIdentifier.trim();
    const cleanLower = clean.toLowerCase();
    if (/^\d+$/.test(clean)) {
      await this.userFrameRepo.delete({
        userId,
        frameId: clean as AutoIncrementID,
      });
    } else {
      await this.userFrameRepo.delete({ userId, frameCode: cleanLower });
    }
    await this.recomputeProfileLevel(userId);
    return { revoked: true };
  }

  async resolveFrameVisualsMap(
    codes: Array<string | null | undefined>,
  ): Promise<
    Map<
      string,
      {
        imageUrl: string | null;
        svgPreset: string | null;
        svgCode: string | null;
      }
    >
  > {
    const unique = Array.from(
      new Set(
        codes.filter((c): c is string => typeof c === 'string' && c.length > 0),
      ),
    );
    const map = new Map<
      string,
      {
        imageUrl: string | null;
        svgPreset: string | null;
        svgCode: string | null;
      }
    >();
    if (unique.length === 0 || !this.avatarFrameRepo) return map;

    const rows = await this.avatarFrameRepo
      .createQueryBuilder('frame')
      .where('frame.code IN (:...codes)', { codes: unique })
      .getMany()
      .catch(() => []);

    for (const row of rows) {
      map.set(row.code, {
        imageUrl: row.imageUrl ?? null,
        svgPreset: row.svgPreset ?? null,
        svgCode:
          row.svgCode ??
          KOSUME_DEFAULT_FRAME_SVGS[row.svgPreset || row.code] ??
          null,
      });
    }
    return map;
  }
}
