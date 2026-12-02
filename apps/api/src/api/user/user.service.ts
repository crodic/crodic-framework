import { AutoIncrementID } from '../../common/types/common.type';
import { slugifyAscii } from '../../common/utils/slug.util';
import { EAccountProvider } from '../../common/constants/entity.enum';
import { ErrorCode } from '../../common/constants/error-code.constant';
import { ValidationException } from '../../common/exceptions/validation.exception';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import assert from 'assert';
import { plainToInstance } from 'class-transformer';
import { ClsService } from 'nestjs-cls';
import {
  AllowedFilter,
  Paginated,
  QueryBuilder,
  QueryParams,
} from '../../common/query-builder';
import { DataSource, EntityManager, In, LessThan, Repository } from 'typeorm';
import { ACCOUNT_RESTORE_GRACE_PERIOD_MS } from '../../common/constants/app.constant';
import { UserFollowEntity } from '../social/entities/user-follow.entity';
import { CollectionItemEntity } from '../collection/entities/collection-item.entity';
import { PostMediaEntity } from '../post/entities/post-media.entity';
import { PostLikeEntity } from '../post/entities/post-like.entity';
import { PostCommentLikeEntity } from '../post/entities/post-comment-like.entity';
import { CosplayerCharacterEntity } from '../cosplayer/entities/cosplayer-character.entity';
import { LeaderboardSnapshotEntity } from '../ranking/entities/leaderboard-snapshot.entity';
import { UserAccountRecoveryService } from '../auth/services/user-account-recovery.service';
import { UserSessionEntity } from '../auth/entities/user-session.entity';
import { CreateUserReqDto } from './dto/create-user.req.dto';
import { UpdateUserReqDto } from './dto/update-user.req.dto';
import { UserResDto } from './dto/user.res.dto';
import { UserAccountEntity } from './entities/user-account.entity';
import { UserEntity } from './entities/user.entity';
import { CosplayerProfileEntity } from '../cosplayer/entities/cosplayer-profile.entity';
import {
  COSPLAYER_EXP_ACTION,
  COSPLAYER_EXP_POINTS,
} from '../cosplayer/constants/cosplayer-level.constant';
import { CosplayerLevelService } from '../cosplayer/services/cosplayer-level.service';
import { PostEntity } from '../post/entities/post.entity';
import { CollectionEntity } from '../collection/entities/collection.entity';
import { PostCommentEntity } from '../post/entities/post-comment.entity';
import { NotificationEntity } from '../notification/entities/notification.entity';
import {
  ENotificationCategory,
  ENotificationType,
} from '../notification/constants/notification.constant';
import { AdminCosplayerProfileInputDto } from './dto/create-user.req.dto';

@Injectable()
export class UserService {
  private readonly logger = new Logger(UserService.name);

  constructor(
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
    @InjectRepository(UserAccountEntity)
    private readonly userAccountRepository: Repository<UserAccountEntity>,
    @InjectRepository(UserSessionEntity)
    private readonly userSessionRepository: Repository<UserSessionEntity>,
    private cls: ClsService,
    private readonly userAccountRecoveryService: UserAccountRecoveryService,
    private readonly dataSource: DataSource,
    @Optional()
    private readonly cosplayerLevelService?: CosplayerLevelService,
  ) {}

  async findAllUser(query: QueryParams): Promise<Paginated<UserResDto>> {
    const queryBuilder = this.userRepository
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.cosplayerProfile', 'cosplayerProfile')
      .withDeleted();

    const result = await QueryBuilder.for(queryBuilder, query)
      .allowedFilters([
        AllowedFilter.partial('email'),
        AllowedFilter.partial('username'),
        AllowedFilter.exact('id'),
        AllowedFilter.trashed(),
        AllowedFilter.callback('verifiedAt', (qb, value) => {
          if (value === 'verified') {
            qb.andWhere('user.verified_at IS NOT NULL');
          } else if (value === 'unverified') {
            qb.andWhere('user.verified_at IS NULL');
          }
        }),
        AllowedFilter.callback('createdAt', (qb, value) => {
          if (!value) return;
          if (Array.isArray(value) && value.length === 2) {
            qb.andWhere('user.created_at BETWEEN :cFrom AND :cTo', {
              cFrom: value[0],
              cTo: value[1],
            });
          } else if (typeof value === 'string' && value.includes(',')) {
            const [from, to] = value.split(',');
            qb.andWhere('user.created_at BETWEEN :cFrom AND :cTo', {
              cFrom: from,
              cTo: to,
            });
          } else {
            qb.andWhere('user.created_at >= :cFrom', { cFrom: value });
          }
        }),
        AllowedFilter.callback('fullName', (qb, value) => {
          qb.andWhere(
            "CONCAT(COALESCE(user.firstName, ''), ' ', COALESCE(user.lastName, '')) ILIKE :fullName",
            { fullName: `%${value}%` },
          );
        }),
        AllowedFilter.callback('search', (qb, value) => {
          qb.andWhere(
            "(user.email ILIKE :search OR user.username ILIKE :search OR CONCAT(COALESCE(user.firstName, ''), ' ', COALESCE(user.lastName, '')) ILIKE :search)",
            { search: `%${value}%` },
          );
        }),
      ])
      .allowedSorts(['id', 'email', 'username', 'createdAt', 'updatedAt'])
      .defaultSort('-id')
      .paginate();

    return new Paginated(
      plainToInstance(UserResDto, result.data, {
        excludeExtraneousValues: true,
      }),
      result.meta,
      result.links,
    );
  }

  async create(dto: CreateUserReqDto): Promise<UserResDto> {
    const { email, password } = dto;
    const { cosplayerProfile: _cosplayerProfile, ...userEntityInput } = dto;

    const user = await this.userRepository.findOne({
      where: {
        email,
      },
      withDeleted: true,
    });

    if (user) {
      throw new ValidationException(ErrorCode.E001);
    }

    if (dto.password !== dto.confirmPassword) {
      throw new ValidationException(ErrorCode.E003);
    }

    const cleanUsername = dto.username
      ? dto.username.replace(/^@+/, '').trim().toLowerCase()
      : undefined;

    if (cleanUsername) {
      const existingUsername = await this.userRepository.findOne({
        where: { username: cleanUsername },
        withDeleted: true,
      });
      if (existingUsername) {
        throw new ConflictException(
          `Username "${cleanUsername}" is already taken`,
        );
      }
    }

    const newUser = new UserEntity({
      ...userEntityInput,
      email,
      ...(cleanUsername ? { username: cleanUsername } : {}),
    });

    const savedUser = await this.dataSource.transaction(async (manager) => {
      const userRepo = manager.getRepository(UserEntity);
      const accountRepo = manager.getRepository(UserAccountEntity);

      const saved = await userRepo.save(newUser);

      if (password) {
        await accountRepo.delete({
          provider: EAccountProvider.LOCAL,
          providerAccountId: saved.email,
        });

        await accountRepo.save(
          new UserAccountEntity({
            userId: saved.id,
            provider: EAccountProvider.LOCAL,
            providerAccountId: saved.email,
            password,
            email: saved.email,
            displayName: `${saved.firstName} ${saved.lastName ?? ''}`.trim(),
          }),
        );
      }

      if (dto.cosplayerProfile) {
        saved.cosplayerProfile = await this.upsertCosplayerProfile(
          manager,
          saved,
          dto.cosplayerProfile,
          cleanUsername,
        );
      }

      return saved;
    });

    await this.userAccountRecoveryService.sendVerificationEmail(savedUser);

    return plainToInstance(UserResDto, savedUser);
  }

  async findOne(id: AutoIncrementID): Promise<UserResDto> {
    assert(id, 'id is required');
    const user = await this.userRepository.findOneOrFail({
      where: { id },
      relations: ['cosplayerProfile'],
      withDeleted: true,
    });

    return user.toDto(UserResDto);
  }

  async findUserCharacters(userId: AutoIncrementID, query: QueryParams) {
    assert(userId, 'userId is required');
    const qb = this.dataSource
      .getRepository(CosplayerCharacterEntity)
      .createQueryBuilder('cc')
      .leftJoinAndSelect('cc.character', 'character')
      .leftJoinAndSelect('character.series', 'series')
      .where('cc.userId = :userId', { userId });

    const paginated = await QueryBuilder.for(qb, query)
      .allowedFilters([
        'characterName',
        'seriesName',
        AllowedFilter.exact('characterId'),
        AllowedFilter.callback('search', (builder, value) => {
          const term = Array.isArray(value) ? String(value[0]) : String(value);
          const clean = term.trim().toLowerCase();
          if (!clean) return;
          builder.andWhere(
            `(LOWER(cc.characterName) LIKE :q OR LOWER(cc.seriesName) LIKE :q OR LOWER(character.name) LIKE :q OR LOWER(series.name) LIKE :q)`,
            { q: `%${clean}%` },
          );
        }),
      ])
      .allowedSorts([
        'sortOrder',
        'characterName',
        'seriesName',
        'albumsCount',
        'photosCount',
        'createdAt',
      ])
      .defaultSort('sortOrder,-createdAt')
      .paginate();

    const mapped = paginated.data.map((cc) => ({
      id: cc.id,
      userId: cc.userId,
      characterId: cc.characterId ?? null,
      characterName: cc.characterName,
      seriesName: cc.seriesName,
      coverImageUrl: cc.coverImageUrl,
      albumsCount: Number(cc.albumsCount || 0),
      photosCount: Number(cc.photosCount || 0),
      sortOrder: Number(cc.sortOrder || 0),
      createdAt: cc.createdAt,
      updatedAt: cc.updatedAt,
      character: cc.character
        ? {
            id: cc.character.id,
            name: cc.character.name,
            slug: cc.character.slug,
            avatarUrl: cc.character.avatarUrl ?? null,
            status: cc.character.status,
            isOfficial: cc.character.isOfficial,
            series: cc.character.series
              ? {
                  id: cc.character.series.id,
                  name: cc.character.series.name,
                  slug: cc.character.series.slug,
                }
              : null,
          }
        : null,
    }));

    return new Paginated(mapped, paginated.meta, paginated.links);
  }

  async update(id: AutoIncrementID, updateUserDto: UpdateUserReqDto) {
    const user = await this.userRepository.findOneByOrFail({ id });

    if (updateUserDto.firstName !== undefined) {
      user.firstName = updateUserDto.firstName;
    }
    if (updateUserDto.lastName !== undefined) {
      user.lastName = updateUserDto.lastName;
    }

    let cleanUsername: string | undefined;
    if (updateUserDto.username !== undefined) {
      cleanUsername = updateUserDto.username
        .replace(/^@+/, '')
        .trim()
        .toLowerCase();
      if (cleanUsername && cleanUsername !== user.username) {
        const existingUsername = await this.userRepository.findOne({
          where: { username: cleanUsername },
        });
        if (existingUsername && String(existingUsername.id) !== String(id)) {
          throw new ConflictException(
            `Username "${cleanUsername}" is already taken`,
          );
        }
      }
      user.username = cleanUsername || null;
    }

    await this.userRepository.save(user);

    if (updateUserDto.cosplayerProfile !== undefined) {
      const profile = await this.upsertCosplayerProfile(
        this.dataSource,
        user,
        updateUserDto.cosplayerProfile,
        cleanUsername,
      );
      user.cosplayerProfile = profile;
    } else if (cleanUsername) {
      await this.dataSource
        .getRepository('cosplayer_profiles')
        .update({ userId: id }, { slug: cleanUsername });
    }

    return user.toDto(UserResDto);
  }

  async toggleVerify(id: AutoIncrementID): Promise<UserResDto> {
    const user = await this.userRepository.findOneOrFail({
      where: { id },
      relations: ['cosplayerProfile'],
    });

    user.verifiedAt = user.verifiedAt ? null : new Date();
    const saved = await this.userRepository.save(user);
    return saved.toDto(UserResDto);
  }

  async toggleCosplayerVerify(id: AutoIncrementID): Promise<UserResDto> {
    const user = await this.userRepository.findOneOrFail({
      where: { id },
      relations: ['cosplayerProfile'],
    });

    if (!user.cosplayerProfile) {
      throw new NotFoundException('User does not have a cosplayer profile');
    }

    user.cosplayerProfile.isVerified = !user.cosplayerProfile.isVerified;
    await this.dataSource
      .getRepository(CosplayerProfileEntity)
      .save(user.cosplayerProfile);

    if (user.cosplayerProfile.isVerified && this.cosplayerLevelService) {
      await this.cosplayerLevelService.awardExp({
        userId: user.id,
        action: COSPLAYER_EXP_ACTION.COSPLAYER_VERIFIED,
        points: COSPLAYER_EXP_POINTS.COSPLAYER_VERIFIED,
        idempotencyKey: `cosplayer_verified:${user.id}`,
        referenceId: String(user.id),
      });
    }

    return user.toDto(UserResDto);
  }

  async adjustCosplayerLevel(
    id: AutoIncrementID,
    dto: { addExp?: number; setLevel?: number; reason?: string },
  ): Promise<UserResDto> {
    const user = await this.userRepository.findOneOrFail({
      where: { id },
      relations: ['cosplayerProfile'],
    });

    if (!user.cosplayerProfile) {
      throw new NotFoundException('User does not have a cosplayer profile');
    }

    if (this.cosplayerLevelService) {
      await this.cosplayerLevelService.adminAdjustExpOrLevel(user.id, dto);
    }

    const updated = await this.userRepository.findOneOrFail({
      where: { id },
      relations: ['cosplayerProfile'],
    });
    return updated.toDto(UserResDto);
  }

  async handleCosplayerRequest(
    id: AutoIncrementID,
    approved: boolean,
  ): Promise<UserResDto> {
    const user = await this.userRepository.findOneOrFail({
      where: { id },
      relations: ['cosplayerProfile'],
    });

    user.notifications = {
      ...(user.notifications || {}),
      cosplayerRoleRequested: false,
    };

    await this.dataSource.transaction(async (manager) => {
      await manager.getRepository(UserEntity).save(user);

      if (approved) {
        await this.upsertCosplayerProfile(
          manager,
          user,
          undefined,
          user.username || undefined,
        );
      }

      const notificationRepo = manager.getRepository(NotificationEntity);
      await notificationRepo.save(
        notificationRepo.create({
          recipientUserId: user.id,
          category: ENotificationCategory.SYSTEM,
          type: approved
            ? ENotificationType.BADGE_AWARDED
            : ENotificationType.SECURITY,
          title: approved
            ? 'Yêu cầu trở thành Cosplayer đã được duyệt'
            : 'Yêu cầu trở thành Cosplayer chưa được duyệt',
          description: approved
            ? 'Chúc mừng! Tài khoản của bạn đã được Admin phê duyệt trở thành Cosplayer chính thức.'
            : 'Yêu cầu trở thành Cosplayer của bạn chưa được phê duyệt. Vui lòng hoàn thiện thêm hồ sơ cá nhân và gửi lại yêu cầu.',
          actionUrl: '/profile',
        }),
      );
    });

    return this.findOne(id);
  }

  private async upsertCosplayerProfile(
    managerOrDataSource: EntityManager | DataSource,
    user: UserEntity,
    profileInput?: AdminCosplayerProfileInputDto,
    explicitSlug?: string,
  ): Promise<CosplayerProfileEntity> {
    const profileRepo = managerOrDataSource.getRepository(
      CosplayerProfileEntity,
    );
    let profile = await profileRepo.findOne({ where: { userId: user.id } });

    const baseDisplayName =
      profileInput?.displayName?.trim() ||
      profile?.displayName ||
      user.fullName ||
      `${user.firstName} ${user.lastName ?? ''}`.trim() ||
      user.username ||
      `User ${user.id}`;

    const requestedSlug = profileInput?.slug
      ? slugifyAscii(profileInput.slug)
      : explicitSlug
        ? slugifyAscii(explicitSlug)
        : undefined;

    let finalSlug =
      requestedSlug ||
      profile?.slug ||
      slugifyAscii(baseDisplayName) ||
      `cosplayer-${user.id}`;

    const slugConflict = await profileRepo.findOne({
      where: { slug: finalSlug },
    });
    if (slugConflict && String(slugConflict.userId) !== String(user.id)) {
      if (profileInput?.slug) {
        throw new ConflictException(`Slug "${finalSlug}" is already taken`);
      }
      finalSlug = `${finalSlug}-${user.id}`;
    }

    if (!profile) {
      profile = profileRepo.create({
        userId: user.id,
        slug: finalSlug,
        displayName: baseDisplayName,
        roleBadge: profileInput?.roleBadge ?? 'Cosplayer',
        avatarUrl: profileInput?.avatarUrl ?? user.avatar ?? null,
        skills: profileInput?.skills ?? [],
        specialties: profileInput?.specialties ?? [],
        awardsBadges: profileInput?.awardsBadges ?? [],
        totalLikesCount: 0,
        albumsCount: 0,
        charactersCount: 0,
        rankingScore: 0,
        isVerified: profileInput?.isVerified ?? false,
        isCraftingCreator: profileInput?.isCraftingCreator ?? false,
      });
    } else {
      profile.slug = finalSlug;
      if (profileInput?.displayName !== undefined) {
        profile.displayName = baseDisplayName;
      }
    }

    if (profileInput) {
      if (profileInput.roleBadge !== undefined)
        profile.roleBadge = profileInput.roleBadge;
      if (profileInput.tagline !== undefined)
        profile.tagline = profileInput.tagline;
      if (profileInput.bio !== undefined) profile.bio = profileInput.bio;
      if (profileInput.artisticBio !== undefined)
        profile.artisticBio = profileInput.artisticBio;
      if (profileInput.avatarUrl !== undefined)
        profile.avatarUrl = profileInput.avatarUrl;
      if (profileInput.coverUrl !== undefined)
        profile.coverUrl = profileInput.coverUrl;
      if (profileInput.locationLabel !== undefined)
        profile.locationLabel = profileInput.locationLabel;
      if (profileInput.workArea !== undefined)
        profile.workArea = profileInput.workArea;
      if (profileInput.heightCm !== undefined)
        profile.heightCm = profileInput.heightCm;
      if (profileInput.experienceYearsNum !== undefined)
        profile.experienceYearsNum = profileInput.experienceYearsNum;
      if (profileInput.skills !== undefined)
        profile.skills = profileInput.skills;
      if (profileInput.specialties !== undefined)
        profile.specialties = profileInput.specialties;
      if (profileInput.awardsBadges !== undefined)
        profile.awardsBadges = profileInput.awardsBadges;
      if (profileInput.contactEmail !== undefined)
        profile.contactEmail = profileInput.contactEmail;
      if (profileInput.contactPhone !== undefined)
        profile.contactPhone = profileInput.contactPhone;
      if (profileInput.facebookUrl !== undefined)
        profile.facebookUrl = profileInput.facebookUrl;
      if (profileInput.instagramUrl !== undefined)
        profile.instagramUrl = profileInput.instagramUrl;
      if (profileInput.tiktokUrl !== undefined)
        profile.tiktokUrl = profileInput.tiktokUrl;
      if (profileInput.twitterUrl !== undefined)
        profile.twitterUrl = profileInput.twitterUrl;
      if (profileInput.isVerified !== undefined)
        profile.isVerified = profileInput.isVerified;
      if (profileInput.isCraftingCreator !== undefined)
        profile.isCraftingCreator = profileInput.isCraftingCreator;
    }

    return profileRepo.save(profile);
  }

  async remove(id: AutoIncrementID) {
    const user = await this.userRepository.findOneByOrFail({ id });

    await this.dataSource.transaction(async (manager) => {
      // Retain UserAccountEntity to preserve credentials and social links during soft delete grace period.
      // Sessions are cleared so the user is immediately logged out on all devices.
      await manager.getRepository(UserSessionEntity).delete({ userId: id });
      await manager
        .getRepository(CosplayerProfileEntity)
        .softDelete({ userId: id });
      await manager.getRepository(PostEntity).softDelete({ authorId: id });
      await manager.getRepository(CollectionEntity).softDelete({ userId: id });
      await manager
        .getRepository(PostCommentEntity)
        .softDelete({ authorId: id });
      await manager.getRepository(UserEntity).softRemove(user);
    });
  }

  async restore(id: AutoIncrementID): Promise<UserResDto> {
    const user = await this.userRepository.findOne({
      where: { id },
      withDeleted: true,
      relations: ['cosplayerProfile'],
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (!user.deletedAt) {
      throw new BadRequestException('User is not deleted');
    }

    // Check if another active user has taken this email
    const activeUser = await this.userRepository.findOne({
      where: { email: user.email },
    });

    if (activeUser && String(activeUser.id) !== String(user.id)) {
      throw new ConflictException(
        'An active user already exists with this email address',
      );
    }

    // Check if another active user has taken this username
    if (user.username) {
      const activeUsername = await this.userRepository.findOne({
        where: { username: user.username },
      });
      if (activeUsername && String(activeUsername.id) !== String(user.id)) {
        throw new ConflictException(
          `Username "${user.username}" is already taken by another active user`,
        );
      }
    }

    // Check if another active cosplayer profile has taken this slug
    if (user.cosplayerProfile?.slug) {
      const activeSlug = await this.dataSource
        .getRepository(CosplayerProfileEntity)
        .findOne({
          where: { slug: user.cosplayerProfile.slug },
        });
      if (activeSlug && String(activeSlug.userId) !== String(user.id)) {
        throw new ConflictException(
          `Cosplayer slug "${user.cosplayerProfile.slug}" is already taken by another active cosplayer`,
        );
      }
    }

    await this.dataSource.transaction(async (manager) => {
      await manager.getRepository(UserEntity).restore(id);
      await manager
        .getRepository(CosplayerProfileEntity)
        .restore({ userId: id });
      await manager.getRepository(PostEntity).restore({ authorId: id });
      await manager.getRepository(CollectionEntity).restore({ userId: id });
      await manager.getRepository(PostCommentEntity).restore({ authorId: id });
    });

    user.deletedAt = null;

    // Send account restoration notice & password reset link
    try {
      await this.userAccountRecoveryService.sendRestoreEmail(user, {
        skipRateLimit: true,
      });
    } catch (err: any) {
      this.logger.warn(
        `Failed to send restoration email to user #${user.id} (${user.email}): ${err.message}`,
      );
    }

    return plainToInstance(UserResDto, user);
  }

  /**
   * Permanently delete user and all related child entities in a transaction.
   * This action is completely irreversible.
   */
  async hardRemove(id: AutoIncrementID): Promise<void> {
    const user = await this.userRepository.findOne({
      where: { id },
      withDeleted: true,
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    await this.dataSource.transaction(async (manager) => {
      // 1. Delete user accounts & sessions
      await manager.getRepository(UserAccountEntity).delete({ userId: id });
      await manager.getRepository(UserSessionEntity).delete({ userId: id });

      // 2. Delete social follows (both directions)
      await manager.getRepository(UserFollowEntity).delete({ followerId: id });
      await manager.getRepository(UserFollowEntity).delete({ followingId: id });

      // 3. Delete collections & items owned by user
      const userCollections = await manager
        .getRepository(CollectionEntity)
        .find({
          where: { userId: id },
          withDeleted: true,
          select: ['id'],
        });
      if (userCollections.length > 0) {
        const colIds = userCollections.map((c) => c.id);
        await manager
          .getRepository(CollectionItemEntity)
          .delete({ collectionId: In(colIds) });
        await manager.getRepository(CollectionEntity).delete({ userId: id });
      }

      // 4. Delete user's authored posts and their dependencies
      const userPosts = await manager.getRepository(PostEntity).find({
        where: { authorId: id },
        withDeleted: true,
        select: ['id'],
      });
      if (userPosts.length > 0) {
        const postIds = userPosts.map((p) => p.id);
        await manager
          .getRepository(CollectionItemEntity)
          .delete({ postId: In(postIds) });
        await manager
          .getRepository(PostMediaEntity)
          .delete({ postId: In(postIds) });
        await manager
          .getRepository(PostLikeEntity)
          .delete({ postId: In(postIds) });
        const postComments = await manager
          .getRepository(PostCommentEntity)
          .find({
            where: { postId: In(postIds) },
            withDeleted: true,
            select: ['id'],
          });
        if (postComments.length > 0) {
          const commentIds = postComments.map((c) => c.id);
          await manager
            .getRepository(PostCommentLikeEntity)
            .delete({ commentId: In(commentIds) })
            .catch(() => undefined);
        }
        await manager
          .getRepository(PostCommentEntity)
          .delete({ postId: In(postIds) });
        await manager.getRepository(PostEntity).delete({ id: In(postIds) });
      }

      // 5. Delete interactions by this user on other content
      await manager.getRepository(PostLikeEntity).delete({ userId: id });
      await manager.getRepository(PostCommentLikeEntity).delete({ userId: id });
      await manager.getRepository(PostCommentEntity).delete({ authorId: id });

      // 6. Delete cosplayer characters and profile
      await manager
        .getRepository(CosplayerCharacterEntity)
        .delete({ userId: id });
      await manager
        .getRepository(CosplayerProfileEntity)
        .delete({ userId: id });

      // 7. Delete leaderboard snapshots
      await manager
        .getRepository(LeaderboardSnapshotEntity)
        .delete({ userId: id });

      // 8. Delete user notifications
      await manager
        .getRepository(NotificationEntity)
        .delete({ recipientUserId: id });

      // 9. Hard delete user record
      await manager.getRepository(UserEntity).delete(id);
    });

    this.logger.log(
      `User #${id} and all related data have been permanently deleted.`,
    );
  }

  /**
   * Daily scheduled purge of soft-deleted users older than 30 days.
   * Runs every day at 3:00 AM UTC.
   */
  async purgeExpiredDeletedUsers(): Promise<number> {
    const thresholdDate = new Date(
      Date.now() - ACCOUNT_RESTORE_GRACE_PERIOD_MS,
    );

    const expiredUsers = await this.userRepository.find({
      where: {
        deletedAt: LessThan(thresholdDate),
      },
      withDeleted: true,
      select: ['id', 'email', 'deletedAt'],
    });

    if (expiredUsers.length === 0) {
      return 0;
    }

    this.logger.log(
      `Found ${expiredUsers.length} users soft-deleted over 30 days ago. Starting hard delete purge...`,
    );

    let purgedCount = 0;
    for (const user of expiredUsers) {
      try {
        await this.hardRemove(user.id);
        purgedCount++;
      } catch (err: any) {
        this.logger.error(
          `Failed to purge expired user #${user.id} (${user.email}): ${err.message}`,
          err.stack,
        );
      }
    }

    this.logger.log(
      `Purge completed: ${purgedCount}/${expiredUsers.length} expired users permanently removed.`,
    );
    return purgedCount;
  }
}
