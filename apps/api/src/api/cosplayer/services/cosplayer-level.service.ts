import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { AutoIncrementID } from '../../../common/types/common.type';
import {
  AVATAR_FRAMES,
  COSPLAYER_LEVEL_TIERS,
  calculateLevelFromExp,
  getCurrentLevelThreshold,
  getNextLevelThreshold,
} from '../constants/cosplayer-level.constant';
import { CosplayerExpLogEntity } from '../entities/cosplayer-exp-log.entity';
import { CosplayerProfileEntity } from '../entities/cosplayer-profile.entity';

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
    const level = calculateLevelFromExp(exp);

    const profile = await em.findOne(CosplayerProfileEntity, {
      where: { userId },
    });
    if (!profile) {
      return { exp, level };
    }

    let equippedFrameCode = profile.equippedFrameCode ?? null;
    if (equippedFrameCode) {
      const frame = AVATAR_FRAMES.find((f) => f.code === equippedFrameCode);
      if (!frame || level < frame.minLevel) {
        equippedFrameCode = null;
      }
    }

    await em.update(
      CosplayerProfileEntity,
      { userId },
      { exp, level, equippedFrameCode },
    );

    return { exp, level };
  }

  async getMyLevelSummary(userId: AutoIncrementID) {
    const profile = await this.profileRepo.findOne({ where: { userId } });
    if (!profile) {
      throw new NotFoundException('Cosplayer profile not found');
    }

    const exp = Number(profile.exp ?? 0);
    const level = Number(profile.level ?? 1);
    const currentLevelExp = getCurrentLevelThreshold(level);
    const nextLevelExp = getNextLevelThreshold(level);
    const tier = COSPLAYER_LEVEL_TIERS.find((t) => t.level === level);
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
      exp,
      titleKey: tier?.titleKey ?? 'novice',
      currentLevelExp,
      nextLevelExp,
      progressPercent,
      equippedFrameCode,
      tiers: COSPLAYER_LEVEL_TIERS,
      frames: AVATAR_FRAMES.map((frame) => ({
        ...frame,
        unlocked: level >= frame.minLevel,
        equipped: equippedFrameCode === frame.code,
      })),
    };
  }

  async equipFrame(userId: AutoIncrementID, frameCode: string | null) {
    const profile = await this.profileRepo.findOne({ where: { userId } });
    if (!profile) {
      throw new NotFoundException('Cosplayer profile not found');
    }

    if (frameCode) {
      const frame = AVATAR_FRAMES.find((f) => f.code === frameCode);
      if (!frame) {
        throw new NotFoundException(`Avatar frame "${frameCode}" not found`);
      }
      if (Number(profile.level ?? 1) < frame.minLevel) {
        throw new ForbiddenException(
          `Requires Cosplayer Level ${frame.minLevel} to equip this frame`,
        );
      }
    }

    await this.profileRepo.update(
      { userId },
      { equippedFrameCode: frameCode || null },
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

      const currentExp = Math.max(0, Number(profile.exp ?? 0));
      let delta = 0;

      if (
        typeof input.setLevel === 'number' &&
        Number.isFinite(input.setLevel)
      ) {
        const clampedLevel = Math.min(
          10,
          Math.max(1, Math.floor(input.setLevel)),
        );
        const targetMinExp = getCurrentLevelThreshold(clampedLevel);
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
}
