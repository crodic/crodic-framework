import { AuthorizationContext } from '../../shared/casl/authorization.type';
import {
  refreshAdminAuthorization,
  isSuperContext,
  isSuperRole,
  assertManageAdmin,
  assertSuperAdmin,
  assertRoleAssignment,
  assertNotLastSuperAdmin,
  lockAdminAuthorization,
} from '../../shared/casl/admin-access';
import { AdminRoleResDto } from '../admin-role/dto/admin-role.res.dto';
import { AdminUserPolicy } from './admin-user.policy';
import { AppActions, AppSubjects } from '../../utils/permissions.constant';
import { AutoIncrementID } from '../../common/types/common.type';
import { ACCOUNT_RESTORE_GRACE_PERIOD_MS } from '../../common/constants/app.constant';
import { CacheKey } from '../../common/constants/cache.constant';
import { EAccountProvider } from '../../common/constants/entity.enum';
import { ErrorCode } from '../../common/constants/error-code.constant';
import { ValidationException } from '../../common/exceptions/validation.exception';
import { EmailQueueService } from '../../background/queues/email-queue/email-queue.service';
import { Cache, CACHE_MANAGER } from '@nestjs/cache-manager';
import {
  BadRequestException,
  ForbiddenException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import assert from 'assert';
import { plainToInstance } from 'class-transformer';
import {
  AllowedFilter,
  Paginated,
  QueryBuilder,
  QueryParams,
} from '../../common/query-builder';
import { DataSource, EntityManager, In, LessThan, Repository } from 'typeorm';
import { AdminAccountRecoveryService } from '../auth/services/admin-account-recovery.service';
import { AdminRoleEntity } from '../admin-role/entities/admin-role.entity';
import { AdminSessionEntity } from '../auth/entities/admin-session.entity';
import { AdminUserResDto } from './dto/admin-user.res.dto';
import { CreateAdminUserReqDto } from './dto/create-admin-user.req.dto';
import { UpdateAdminUserReqDto } from './dto/update-admin-user.req.dto';
import { AdminAccountEntity } from './entities/admin-account.entity';
import { AdminUserEntity } from './entities/admin-user.entity';

@Injectable()
export class AdminUserService {
  private readonly logger = new Logger(AdminUserService.name);

  constructor(
    @InjectRepository(AdminUserEntity)
    private readonly adminUserRepository: Repository<AdminUserEntity>,
    @InjectRepository(AdminAccountEntity)
    private readonly adminAccountRepository: Repository<AdminAccountEntity>,
    @InjectRepository(AdminSessionEntity)
    private readonly adminSessionRepository: Repository<AdminSessionEntity>,
    @InjectRepository(AdminRoleEntity)
    private readonly roleRepository: Repository<AdminRoleEntity>,
    @Inject(CACHE_MANAGER)
    private readonly cacheManager: Cache,
    private readonly adminAccountRecoveryService: AdminAccountRecoveryService,
    private readonly emailQueueService: EmailQueueService,
    private readonly dataSource: DataSource,
  ) {}

  async roleAssignmentOptions(context: AuthorizationContext) {
    assertRoleAssignment(context, []);
    const roles = await this.roleRepository.find({
      relations: ['permissionEntities'],
    });
    if (context.ability.can(AppActions.Manage, AppSubjects.All)) {
      return roles.map((role) => role.toDto(AdminRoleResDto));
    }
    const allowed = new Set(
      context.actor.type === 'admin'
        ? (context.actor.user.assignableRoles ?? []).map((r) => String(r.id))
        : [],
    );
    return roles
      .filter((role) => !isSuperRole(role) && allowed.has(String(role.id)))
      .map((role) => role.toDto(AdminRoleResDto));
  }

  private capabilities(user: AdminUserEntity, context?: AuthorizationContext) {
    const allows = (action: AppActions) => {
      if (!context) return false;
      try {
        new AdminUserPolicy().authorize(context, action, user);
        return true;
      } catch (error) {
        if (error instanceof ForbiddenException) return false;
        throw error;
      }
    };
    return {
      update: allows(AppActions.Update),
      delete: allows(AppActions.Delete),
      assignRoles: !user.deletedAt && allows(AppActions.AssignRoles),
      delegateRoles: !user.deletedAt && isSuperContext(context),
    };
  }

  async hasAdmin(): Promise<boolean> {
    const cacheKey = CacheKey.SYSTEM_HAS_ADMIN;
    const cached = await this.cacheManager.get<boolean>(cacheKey);
    if (cached !== undefined) {
      return cached;
    }
    const count = await this.adminUserRepository.count();
    const hasAdmin = count > 0;

    await this.cacheManager.set(cacheKey, hasAdmin, 60_000);

    return hasAdmin;
  }

  async createWithManager(
    manager: EntityManager,
    data: CreateAdminUserReqDto & { verifiedAt?: Date },
  ) {
    const repo = manager.getRepository(AdminUserEntity);
    const accountRepo = manager.getRepository(AdminAccountEntity);
    const roleRepo = manager.getRepository(AdminRoleEntity);
    const roles = await roleRepo.findBy({ id: In(data.roleIds) });
    if (roles.length !== data.roleIds.length) {
      throw new ValidationException(ErrorCode.E002);
    }
    const adminUser = await repo.save(
      repo.create({
        firstName: data.firstName,
        lastName: data.lastName,
        email: data.email,
        bio: data.bio,
        phone: data.phone,
        birthday: data.birthday ? new Date(data.birthday) : undefined,
        roles,
        verifiedAt: data.verifiedAt ?? new Date(),
      }),
    );

    if (data.password) {
      await accountRepo.delete({
        provider: EAccountProvider.LOCAL,
        providerAccountId: adminUser.email,
      });

      await accountRepo.save(
        new AdminAccountEntity({
          adminUserId: adminUser.id,
          provider: EAccountProvider.LOCAL,
          providerAccountId: adminUser.email,
          password: data.password,
        }),
      );
    }

    await this.cacheManager.del(CacheKey.SYSTEM_HAS_ADMIN);

    return adminUser;
  }

  async create(
    dto: CreateAdminUserReqDto,
    context?: AuthorizationContext,
  ): Promise<AdminUserResDto> {
    const {
      email,
      password,
      bio,
      firstName,
      lastName,
      roleIds,
      birthday,
      phone,
    } = dto;

    const user = await this.adminUserRepository.findOne({
      where: {
        email,
      },
      withDeleted: true,
    });

    if (user) {
      throw new ValidationException(ErrorCode.E001);
    }

    const roles = await this.roleRepository.findBy({
      id: In(roleIds),
    });

    if (roles.length !== roleIds.length) {
      throw new ValidationException(ErrorCode.E002);
    }

    assertRoleAssignment(context, roles);

    const newUser = new AdminUserEntity({
      firstName,
      lastName,
      email,
      bio,
      roles,
      assignableRoles: [],
      birthday: birthday ? new Date(birthday) : undefined,
      phone,
    });

    const savedUser = await this.dataSource.transaction(async (manager) => {
      const userRepo = manager.getRepository(AdminUserEntity);
      const accountRepo = manager.getRepository(AdminAccountEntity);

      await lockAdminAuthorization(manager);
      const authorization = await refreshAdminAuthorization(manager, context);
      new AdminUserPolicy().authorize(authorization, AppActions.Create);
      assertRoleAssignment(authorization, roles);
      const saved = await userRepo.save(newUser);

      if (password) {
        await accountRepo.delete({
          provider: EAccountProvider.LOCAL,
          providerAccountId: saved.email,
        });

        await accountRepo.save(
          new AdminAccountEntity({
            adminUserId: saved.id,
            provider: EAccountProvider.LOCAL,
            providerAccountId: saved.email,
            password,
          }),
        );
      }

      return saved;
    });

    await this.adminAccountRecoveryService.sendVerificationEmail(savedUser, {
      skipRateLimit: true,
    });

    return plainToInstance(AdminUserResDto, savedUser);
  }

  async findAllUser(
    query: QueryParams,
    context?: AuthorizationContext,
  ): Promise<Paginated<AdminUserResDto>> {
    const queryBuilder = this.adminUserRepository
      .createQueryBuilder('admin')
      .leftJoinAndSelect('admin.roles', 'roles')
      .leftJoinAndSelect('roles.permissionEntities', 'permissionEntities')
      .withDeleted();

    const result = await QueryBuilder.for(queryBuilder, query)
      .allowedFilters([
        AllowedFilter.partial('email'),
        AllowedFilter.exact('roles.id'),
        AllowedFilter.trashed(),
        AllowedFilter.callback('verifiedAt', (qb, value) => {
          if (value === 'verified') {
            qb.andWhere('admin.verified_at IS NOT NULL');
          } else if (value === 'unverified') {
            qb.andWhere('admin.verified_at IS NULL');
          }
        }),
        AllowedFilter.callback('fullName', (qb, value) => {
          qb.andWhere(
            "CONCAT(COALESCE(admin.firstName, ''), ' ', COALESCE(admin.lastName, '')) ILIKE :fullName",
            { fullName: `%${value}%` },
          );
        }),
        AllowedFilter.callback('search', (qb, value) => {
          qb.andWhere(
            "(admin.email ILIKE :search OR CONCAT(COALESCE(admin.firstName, ''), ' ', COALESCE(admin.lastName, '')) ILIKE :search)",
            { search: `%${value}%` },
          );
        }),
      ])
      .allowedSorts(['id', 'email', 'fullName', 'createdAt', 'updatedAt'])
      .defaultSort('-id')
      .paginate();

    return new Paginated(
      plainToInstance(
        AdminUserResDto,
        result.data.map((user) => ({
          ...user,
          capabilities: this.capabilities(user, context),
        })),
        {
          excludeExtraneousValues: true,
        },
      ),
      result.meta,
      result.links,
    );
  }

  async findOne(
    id: AutoIncrementID,
    context?: AuthorizationContext,
  ): Promise<AdminUserResDto> {
    assert(id, 'id is required');
    const user = await this.adminUserRepository.findOneOrFail({
      where: { id },
      withDeleted: true,
      relations: ['roles', 'roles.permissionEntities'],
    });

    return plainToInstance(AdminUserResDto, {
      ...user,
      capabilities: this.capabilities(user, context),
    });
  }

  /** Profile changes deliberately exclude eager role/delegation relations. */
  async update(
    id: AutoIncrementID,
    dto: UpdateAdminUserReqDto,
    context?: AuthorizationContext,
  ) {
    await this.dataSource.transaction(async (manager) => {
      await lockAdminAuthorization(manager);
      const authorization = await refreshAdminAuthorization(manager, context);
      const repo = manager.getRepository(AdminUserEntity);
      const user = await repo.findOneOrFail({
        where: { id },
        relations: ['roles', 'roles.permissionEntities'],
      });
      new AdminUserPolicy().authorize(authorization, AppActions.Update, user);
      await repo.save({
        id,
        firstName: dto.firstName,
        lastName: dto.lastName,
        email: dto.email,
        phone: dto.phone,
        bio: dto.bio,
        birthday: dto.birthday,
      });
    });
  }

  async assignRoles(
    id: AutoIncrementID,
    roleIds: AutoIncrementID[],
    context: AuthorizationContext,
  ) {
    await this.dataSource.transaction(async (manager) => {
      await lockAdminAuthorization(manager);
      context = await refreshAdminAuthorization(manager, context);
      const repo = manager.getRepository(AdminUserEntity);
      const user = await repo.findOneOrFail({
        where: { id },
        relations: ['roles', 'roles.permissionEntities'],
      });
      assertManageAdmin(context, user);
      const roles = await manager.getRepository(AdminRoleEntity).find({
        where: { id: In(roleIds) },
        relations: ['permissionEntities'],
      });
      if (roles.length !== roleIds.length)
        throw new ValidationException(ErrorCode.E002);
      const oldIds = new Set(user.roles.map((r) => String(r.id)));
      const nextIds = new Set(roles.map((r) => String(r.id)));
      const changed = [
        ...user.roles.filter((r) => !nextIds.has(String(r.id))),
        ...roles.filter((r) => !oldIds.has(String(r.id))),
      ];
      // Require assignment authority even when the submitted membership is unchanged.
      assertRoleAssignment(context, changed);
      await assertNotLastSuperAdmin(manager, user, roles);
      await repo.save({ id: user.id, roles });
    });
    return this.findOne(id, context);
  }

  async delegateRoles(
    id: AutoIncrementID,
    roleIds: AutoIncrementID[],
    context: AuthorizationContext,
  ) {
    assertSuperAdmin(context);
    await this.dataSource.transaction(async (manager) => {
      await lockAdminAuthorization(manager);
      context = await refreshAdminAuthorization(manager, context);
      const repo = manager.getRepository(AdminUserEntity);
      assertSuperAdmin(context);
      const user = await repo.findOneOrFail({ where: { id } });
      const roles = await manager.getRepository(AdminRoleEntity).find({
        where: { id: In(roleIds) },
        relations: ['permissionEntities'],
      });
      if (roles.length !== roleIds.length)
        throw new ValidationException(ErrorCode.E002);
      // SUPER delegation is never available to ordinary administrators.
      if (roles.some((r) => isSuperRole(r))) {
        throw new BadRequestException(
          'Super administrator roles cannot be delegated',
        );
      }
      await repo.save({ id: user.id, assignableRoles: roles });
    });
    return this.findOne(id, context);
  }

  async remove(id: AutoIncrementID, context?: AuthorizationContext) {
    await this.dataSource.transaction(async (manager) => {
      await lockAdminAuthorization(manager);
      context = await refreshAdminAuthorization(manager, context);
      const admin = await manager.getRepository(AdminUserEntity).findOneOrFail({
        where: { id },
        relations: ['roles', 'roles.permissionEntities'],
      });
      new AdminUserPolicy().authorize(context, AppActions.Delete, admin);
      await assertNotLastSuperAdmin(manager, admin);
      // Retain AdminAccountEntity to preserve credentials during soft delete grace period.
      // Sessions are cleared so the admin is immediately logged out on all devices.
      await manager
        .getRepository(AdminSessionEntity)
        .delete({ adminUserId: id });
      await manager.getRepository(AdminUserEntity).softRemove(admin);
    });

    await this.cacheManager.del(CacheKey.SYSTEM_HAS_ADMIN);
  }

  /** Permanently remove a trashed admin and revoke all credentials and sessions. */
  async hardRemove(
    id: AutoIncrementID,
    actorId?: AutoIncrementID,
    context?: AuthorizationContext,
  ): Promise<void> {
    if (actorId !== undefined && String(id) === String(actorId)) {
      throw new BadRequestException(
        'You cannot permanently delete your own admin account',
      );
    }
    const admin = await this.adminUserRepository.findOne({
      where: { id },
      withDeleted: true,
    });
    if (!admin) throw new NotFoundException('Admin user not found');
    assertManageAdmin(context, admin);
    if (!admin.deletedAt)
      throw new BadRequestException(
        'Move the admin to trash before permanent deletion',
      );
    await this.dataSource.transaction(async (manager) => {
      await lockAdminAuthorization(manager);
      const authorization = await refreshAdminAuthorization(manager, context);
      const current = await manager
        .getRepository(AdminUserEntity)
        .findOneOrFail({
          where: { id },
          withDeleted: true,
          relations: ['roles', 'roles.permissionEntities'],
        });
      new AdminUserPolicy().authorize(
        authorization,
        AppActions.Delete,
        current,
      );
      if (!current.deletedAt)
        throw new BadRequestException(
          'Move the admin to trash before permanent deletion',
        );
      await manager
        .getRepository(AdminSessionEntity)
        .delete({ adminUserId: id });
      await manager
        .getRepository(AdminAccountEntity)
        .delete({ adminUserId: id });
      // Membership rows cascade; authored records retain their SET NULL references.
      await manager.getRepository(AdminUserEntity).delete(id);
    });
    await this.cacheManager.del(CacheKey.SYSTEM_HAS_ADMIN);
    this.logger.log(`Admin #${id} has been permanently deleted.`);
  }

  async restore(
    id: AutoIncrementID,
    context?: AuthorizationContext,
  ): Promise<AdminUserResDto> {
    const admin = await this.adminUserRepository.findOne({
      where: { id },
      withDeleted: true,
      relations: ['roles', 'roles.permissionEntities'],
    });

    if (!admin) {
      throw new NotFoundException('Admin user not found');
    }

    assertManageAdmin(context, admin);

    if (!admin.deletedAt) {
      throw new BadRequestException('Admin user is not deleted');
    }

    const activeAdmin = await this.adminUserRepository.findOne({
      where: { email: admin.email },
    });

    if (activeAdmin) {
      throw new ConflictException(
        'An active admin user already exists with this email address',
      );
    }

    await this.dataSource.transaction(async (manager) => {
      await lockAdminAuthorization(manager);
      const authorization = await refreshAdminAuthorization(manager, context);
      const repo = manager.getRepository(AdminUserEntity);
      const current = await repo.findOneOrFail({
        where: { id },
        withDeleted: true,
        relations: ['roles', 'roles.permissionEntities'],
      });
      new AdminUserPolicy().authorize(
        authorization,
        AppActions.Update,
        current,
      );
      if (!current.deletedAt)
        throw new BadRequestException('Admin user is not deleted');
      await repo.restore(id);
    });

    admin.deletedAt = null;

    await this.adminAccountRecoveryService.sendVerificationEmail(admin, {
      skipRateLimit: true,
    });

    await this.cacheManager.del(CacheKey.SYSTEM_HAS_ADMIN);

    return plainToInstance(AdminUserResDto, admin, {
      excludeExtraneousValues: true,
    });
  }

  async resendVerification(
    id: AutoIncrementID,
    context?: AuthorizationContext,
  ): Promise<{ message: string }> {
    const user = await this.adminUserRepository.findOne({
      where: { id },
    });

    if (!user) {
      throw new NotFoundException('Admin user not found');
    }

    assertManageAdmin(context, user);

    if (user.verifiedAt) {
      throw new BadRequestException('Admin user is already verified');
    }

    await this.adminAccountRecoveryService.sendVerificationEmail(user);

    return { message: 'Verification email has been sent successfully' };
  }

  /**
   * Business Rule: Daily scheduled purge of soft-deleted admin accounts.
   * Accounts soft-deleted more than 30 days ago (ACCOUNT_RESTORE_GRACE_PERIOD_MS)
   * are permanently hard-deleted. Sends notification emails to the deleted users
   * and dispatches a summary report to active system administrators.
   */
  async hardDeleteOldAccounts() {
    const thresholdDate = new Date(
      Date.now() - ACCOUNT_RESTORE_GRACE_PERIOD_MS,
    );

    const usersToDelete = await this.adminUserRepository.find({
      where: {
        deletedAt: LessThan(thresholdDate),
      },
      withDeleted: true,
    });

    if (usersToDelete.length === 0) {
      return;
    }

    // Hard delete records from the database
    const idsToDelete = usersToDelete.map((u) => u.id);
    await this.adminUserRepository.delete({
      id: In(idsToDelete),
    });

    // Notify each permanently deleted account owner
    for (const user of usersToDelete) {
      await this.emailQueueService.sendMail({
        to: user.email,
        subject: 'Your account has been deleted',
        template: 'admin-account-hard-deleted',
        context: {
          adminName: user.fullName || user.firstName,
          deletedAt: user.deletedAt?.toISOString() ?? new Date().toISOString(),
        },
      });
    }

    // Send summary report to active admins with email notifications enabled
    const allAdmins = await this.adminUserRepository.find();
    const adminsToNotify = allAdmins.filter(
      (admin) => admin.notifications?.email !== false,
    );

    if (adminsToNotify.length > 0) {
      await this.emailQueueService.sendMail({
        to: adminsToNotify[0].email,
        cc: adminsToNotify.slice(1).map((admin) => admin.email),
        subject: `Admin Account Deletion Report (${usersToDelete.length} deleted)`,
        template: 'admin-account-hard-deleted-report',
        context: {
          adminName: 'quản trị viên',
          deletedCount: usersToDelete.length,
        },
      });
    }
  }
}
