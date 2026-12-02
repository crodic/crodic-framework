import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { AutoIncrementID } from '../../../common/types/common.type';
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
    @InjectRepository(CosplayerLevelConfigEntity)
    private readonly levelConfigRepo: Repository<CosplayerLevelConfigEntity>,
    @InjectRepository(AvatarFrameEntity)
    private readonly avatarFrameRepo: Repository<AvatarFrameEntity>,
    @InjectRepository(UserAvatarFrameEntity)
    private readonly userFrameRepo: Repository<UserAvatarFrameEntity>,
    @InjectRepository(SettingEntity)
    private readonly settingRepo: Repository<SettingEntity>,
    private readonly dataSource: DataSource,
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

    let equippedFrameId: AutoIncrementID | null =
      profile.equippedFrameId ?? null;
    if (equippedFrameId) {
      const frame = frames.find((f) => f.id === equippedFrameId);
      const grantedMap = await this.getUserGrantedFrameMap(userId, em);
      const isGranted = frame ? grantedMap.has(frame.id) : false;
      const isUnlockedByLevel =
        frame?.minLevel !== null &&
        frame?.minLevel !== undefined &&
        level >= frame.minLevel;

      if (!frame || !frame.isActive || (!isUnlockedByLevel && !isGranted)) {
        equippedFrameId = null;
      }
    }

    await em.update(
      CosplayerProfileEntity,
      { userId },
      { exp, level, equippedFrameId },
    );

    return { exp, level };
  }

  private async getUserGrantedFrameMap(
    userId: AutoIncrementID,
    manager?: EntityManager,
  ): Promise<Map<string, { source: string; expiresAt: Date | null }>> {
    const rows = manager
      ? await manager.find(UserAvatarFrameEntity, { where: { userId } })
      : await this.userFrameRepo.find({ where: { userId } });

    const now = Date.now();
    const map = new Map<string, { source: string; expiresAt: Date | null }>();
    for (const row of rows) {
      if (!row.expiresAt || row.expiresAt.getTime() > now) {
        map.set(String(row.frameId), {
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
    const setting = manager
      ? await manager.findOne(SettingEntity, {
          where: { key: 'cosplayer_max_level' },
        })
      : await this.settingRepo.findOne({
          where: { key: 'cosplayer_max_level' },
        });
    if (setting && typeof setting.value === 'number') {
      maxLevel = Math.min(50, Math.max(1, Math.floor(setting.value)));
    }

    const [levelRows, frameRows] = manager
      ? await Promise.all([
          manager.find(CosplayerLevelConfigEntity, { order: { level: 'ASC' } }),
          manager.find(AvatarFrameEntity, {
            order: { sortOrder: 'ASC', id: 'ASC' },
          }),
        ])
      : await Promise.all([
          this.levelConfigRepo.find({ order: { level: 'ASC' } }),
          this.avatarFrameRepo.find({
            order: { sortOrder: 'ASC', id: 'ASC' },
          }),
        ]);

    const activeFrameIds = new Set(frameRows.map((f) => f.id));

    const tiers =
      levelRows.length > 0
        ? levelRows
            .filter((r) => r.level >= 1 && r.level <= maxLevel)
            .map((r) => ({
              level: Number(r.level),
              minExp: Number(r.minExp),
              title: r.title,
              titleKey: r.titleKey ?? null,
              frameId:
                r.frameId && activeFrameIds.has(r.frameId) ? r.frameId : null,
            }))
        : [
            {
              level: 1,
              minExp: 0,
              title: 'Level 1',
              titleKey: null as string | null,
              frameId: null as string | null,
            },
          ];

    const frameMinLevelById = new Map<string, number>();
    for (const tier of tiers) {
      if (tier.frameId && !frameMinLevelById.has(tier.frameId)) {
        frameMinLevelById.set(tier.frameId, tier.level);
      }
    }

    const frames = frameRows.map((f) => ({
      id: f.id,
      name: f.name,
      imageUrl: f.imageUrl,
      scaleRatio: Number(f.scaleRatio ?? 1.45),
      isActive: f.isActive,
      sortOrder: f.sortOrder,
      minLevel: frameMinLevelById.get(f.id) ?? null,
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
    const equippedFrameId = profile.equippedFrameId ?? null;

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
      title: currentTier?.title ?? `Level ${level}`,
      titleKey: currentTier?.titleKey ?? null,
      currentLevelExp,
      nextLevelExp,
      progressPercent,
      equippedFrameId,
      tiers,
      frames: frames
        .filter(
          (f) => f.isActive && (f.minLevel !== null || grantedMap.has(f.id)),
        )
        .map((frame) => {
          const grant = grantedMap.get(frame.id);
          const unlockedByLevel =
            frame.minLevel !== null && level >= frame.minLevel;
          return {
            ...frame,
            unlocked: unlockedByLevel || Boolean(grant),
            granted: Boolean(grant),
            grantSource: grant?.source ?? null,
            expiresAt: grant?.expiresAt ?? null,
            equipped: equippedFrameId === frame.id,
          };
        }),
    };
  }

  async equipFrame(userId: AutoIncrementID, frameId: string | null) {
    const profile = await this.profileRepo.findOne({ where: { userId } });
    if (!profile) {
      throw new NotFoundException('Cosplayer profile not found');
    }

    let resolvedFrameId: AutoIncrementID | null = null;

    if (frameId) {
      const [{ frames }, grantedMap] = await Promise.all([
        this.getDynamicLevelConfig(),
        this.getUserGrantedFrameMap(userId),
      ]);
      const frame = frames.find((f) => f.id === frameId && f.isActive);
      if (!frame) {
        throw new NotFoundException(`Avatar frame #${frameId} not found`);
      }
      const isGranted = grantedMap.has(frame.id);
      const isUnlockedByLevel =
        frame.minLevel !== null && Number(profile.level ?? 1) >= frame.minLevel;
      if (!isUnlockedByLevel && !isGranted) {
        throw new ForbiddenException(
          frame.minLevel !== null
            ? `Requires Cosplayer Level ${frame.minLevel} to equip this frame`
            : `Avatar frame #${frameId} is not unlocked for this user`,
        );
      }
      resolvedFrameId = frame.id as AutoIncrementID;
    }

    await this.profileRepo.update(
      { userId },
      { equippedFrameId: resolvedFrameId },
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

      const [allFrames, existingRows] = await Promise.all([
        em.find(AvatarFrameEntity),
        em.find(CosplayerLevelConfigEntity),
      ]);
      const validFrameIds = new Set<string>(allFrames.map((f) => String(f.id)));
      const existingByLevel = new Map(existingRows.map((r) => [r.level, r]));

      const inputMap = new Map(input.levels.map((l) => [l.level, l]));
      const rowsToSave: CosplayerLevelConfigEntity[] = [];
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

        const resolvedFrameId =
          item && item.frameId !== undefined
            ? item.frameId && validFrameIds.has(item.frameId)
              ? (item.frameId as AutoIncrementID)
              : null
            : undefined;

        const existingRow = existingByLevel.get(lvl);
        if (existingRow) {
          existingRow.minExp = minExp;
          if (item?.title) existingRow.title = item.title.trim();
          if (item && item.titleKey !== undefined) {
            existingRow.titleKey = item.titleKey;
          }
          if (resolvedFrameId !== undefined) {
            existingRow.frameId = resolvedFrameId;
          }
          rowsToSave.push(existingRow);
        } else {
          rowsToSave.push(
            em.create(CosplayerLevelConfigEntity, {
              level: lvl,
              minExp,
              title: item?.title?.trim() || `Level ${lvl}`,
              titleKey: item?.titleKey ?? null,
              frameId: resolvedFrameId ?? null,
            }),
          );
        }
      }

      if (rowsToSave.length > 0) {
        await em.save(CosplayerLevelConfigEntity, rowsToSave);
      }
    });

    return this.getAdminLevelAndFrameConfig();
  }

  async createAvatarFrame(dto: {
    name: string;
    imageUrl: string;
    scaleRatio?: number;
    isActive?: boolean;
    sortOrder?: number;
  }) {
    const cleanImageUrl = dto.imageUrl.trim();
    if (!cleanImageUrl) {
      throw new BadRequestException('Frame imageUrl is required');
    }

    const frame = this.avatarFrameRepo.create({
      name: dto.name.trim(),
      imageUrl: cleanImageUrl,
      scaleRatio: dto.scaleRatio ?? 1.45,
      isActive: dto.isActive ?? true,
      sortOrder: dto.sortOrder ?? 100,
    });
    return this.avatarFrameRepo.save(frame);
  }

  async updateAvatarFrame(
    id: AutoIncrementID,
    dto: {
      name?: string;
      imageUrl?: string;
      scaleRatio?: number;
      isActive?: boolean;
      sortOrder?: number;
    },
  ) {
    const frame = await this.avatarFrameRepo.findOne({ where: { id } });
    if (!frame) {
      throw new NotFoundException(`Avatar frame #${id} not found`);
    }
    if (dto.name !== undefined) frame.name = dto.name.trim();
    if (dto.imageUrl !== undefined) {
      const cleanImageUrl = dto.imageUrl.trim();
      if (!cleanImageUrl) {
        throw new BadRequestException('Frame imageUrl cannot be empty');
      }
      frame.imageUrl = cleanImageUrl;
    }
    if (dto.scaleRatio !== undefined) frame.scaleRatio = dto.scaleRatio;
    if (dto.isActive !== undefined) frame.isActive = dto.isActive;
    if (dto.sortOrder !== undefined) frame.sortOrder = dto.sortOrder;
    return this.avatarFrameRepo.save(frame);
  }

  async deleteAvatarFrame(id: AutoIncrementID) {
    const frame = await this.avatarFrameRepo.findOne({ where: { id } });
    if (!frame) {
      throw new NotFoundException(`Avatar frame #${id} not found`);
    }
    await this.dataSource.transaction(async (em) => {
      await em.update(
        CosplayerLevelConfigEntity,
        { frameId: frame.id },
        { frameId: null },
      );
      await em.update(
        CosplayerProfileEntity,
        { equippedFrameId: frame.id },
        { equippedFrameId: null },
      );
      await em.delete(AvatarFrameEntity, { id });
    });
    return { deleted: true };
  }

  async getUserGrantedFrames(userId: AutoIncrementID) {
    return this.userFrameRepo.find({
      where: { userId },
      order: { createdAt: 'DESC' },
    });
  }

  async grantFrameToUser(
    userId: AutoIncrementID,
    dto: {
      frameId: string;
      source?: string;
      sourceRefId?: string | null;
      note?: string | null;
      expiresAt?: string | null;
    },
  ) {
    const cleanId = dto.frameId.trim() as AutoIncrementID;
    const frame = await this.avatarFrameRepo.findOne({
      where: { id: cleanId },
    });
    if (!frame) {
      throw new NotFoundException(`Avatar frame #${cleanId} not found`);
    }

    const existing = await this.userFrameRepo.findOne({
      where: { userId, frameId: frame.id },
    });
    const expiresAt = dto.expiresAt ? new Date(dto.expiresAt) : null;
    if (existing) {
      existing.source = dto.source || existing.source || 'admin';
      existing.sourceRefId = dto.sourceRefId ?? existing.sourceRefId;
      existing.note = dto.note ?? existing.note;
      existing.expiresAt = expiresAt;
      return this.userFrameRepo.save(existing);
    }

    const created = this.userFrameRepo.create({
      userId,
      frameId: frame.id,
      source: dto.source || 'admin',
      sourceRefId: dto.sourceRefId ?? null,
      note: dto.note ?? null,
      expiresAt,
    });
    return this.userFrameRepo.save(created);
  }

  async revokeFrameFromUser(userId: AutoIncrementID, frameId: AutoIncrementID) {
    await this.userFrameRepo.delete({
      userId,
      frameId,
    });
    await this.recomputeProfileLevel(userId);
    return { revoked: true };
  }

  async resolveFrameVisualsMap(
    frameIds: Array<string | null | undefined>,
  ): Promise<
    Map<
      string,
      {
        imageUrl: string;
        scaleRatio: number;
      }
    >
  > {
    const unique = Array.from(
      new Set(
        frameIds.filter(
          (id): id is string => typeof id === 'string' && id.length > 0,
        ),
      ),
    );
    const map = new Map<
      string,
      {
        imageUrl: string;
        scaleRatio: number;
      }
    >();
    if (unique.length === 0) return map;

    const rows = await this.avatarFrameRepo
      .createQueryBuilder('frame')
      .where('frame.id IN (:...ids)', { ids: unique })
      .andWhere('frame.isActive = true')
      .getMany();

    for (const row of rows) {
      map.set(row.id, {
        imageUrl: row.imageUrl,
        scaleRatio: Number(row.scaleRatio ?? 1.45),
      });
    }
    return map;
  }
}
