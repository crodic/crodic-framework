import {
  ClassSerializerInterceptor,
  ValidationPipe,
  VersioningType,
  ForbiddenException,
  INestApplication,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { parse } from 'dotenv';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Client } from 'pg';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AdminPermissionEntity } from '../admin-permission/entities/admin-permission.entity';
import { AdminRoleEntity } from '../admin-role/entities/admin-role.entity';
import { AdminRoleController } from '../admin-role/admin-role.controller';
import { AdminRoleService } from '../admin-role/admin-role.service';
import { AdminAuthenticationController } from '../auth/controllers/admin-auth.controller';
import { AdminSessionEntity } from '../auth/entities/admin-session.entity';
import { ProdOnlyThrottleGuard } from '../auth/guards/ProdOnlyThrottle.guard';
import { AdminAuthService } from '../auth/services/admin-auth.service';
import { AdminAccountRecoveryService } from '../auth/services/admin-account-recovery.service';
import { AuthSessionService } from '../auth/services/auth-session.service';
import { AdminTwoFactorService } from '../auth/services/admin-two-factor.service';
import { AdminAuthGuard } from '../../guards/admin-auth.guard';
import { CaslAbilityFactory } from '../../shared/casl/ability.factory';
import {
  AuthorizationContext,
  AuthorizationRequest,
} from '../../shared/casl/authorization.type';
import { SnakeNamingStrategy } from '../../database/naming-strategies/snake-naming.strategy';
import { AddAdminRoleDelegation1797062265134 } from '../../database/migrations/1797062265134-AddAdminRoleDelegation';
import { AdminUserController } from './admin-user.controller';
import { AdminUserService } from './admin-user.service';
import { AdminUserEntity } from './entities/admin-user.entity';
import { AdminAccountEntity } from './entities/admin-account.entity';
import { AutoIncrementID } from '../../common/types/common.type';

// Opt in: AUTHORIZATION_DB_TEST=1 node node_modules/jest/bin/jest.js --runInBand admin-authorization.postgres
// Creates and drops its own database; never migrates or modifies the configured database.
const postgres =
  // eslint-disable-next-line turbo/no-undeclared-env-vars -- Opt-in suite runs directly with Jest, outside cached tasks.
  process.env.AUTHORIZATION_DB_TEST === '1' ? describe : describe.skip;
postgres('admin authorization with PostgreSQL and real HTTP policies', () => {
  let app: INestApplication;
  let db: DataSource;
  let connection: Client;
  let databaseName: string;
  let service: AdminUserService;
  let authService: AdminAuthService;
  let superUser: AdminUserEntity;
  let superRole: AdminRoleEntity;
  let development: AdminRoleEntity;
  let management: AdminRoleEntity;
  let secondSuper: AdminUserEntity;
  const factory = new CaslAbilityFactory();
  const cache = { get: jest.fn(), set: jest.fn(), del: jest.fn() };
  const recovery = { sendVerificationEmail: jest.fn() };
  const email = { sendMail: jest.fn() };
  const sessions = { revokeAllSessions: jest.fn() };
  const id = (value: string) => value as AutoIncrementID;
  const context = async (
    userId: AutoIncrementID,
  ): Promise<AuthorizationContext> => {
    const user = await db
      .getRepository(AdminUserEntity)
      .findOneByOrFail({ id: userId });
    return {
      actor: { type: 'admin', user },
      ability: factory.createForAdmin(user),
    };
  };
  const createDto = (name: string, roleIds: AutoIncrementID[]) => ({
    firstName: name,
    lastName: 'Admin',
    email: `${name}@example.com`,
    password: 'Password@123',
    roleIds,
  });

  beforeAll(async () => {
    const env = parse(
      readFileSync(resolve(__dirname, '../../../.env.testing')),
    );
    const options = {
      host: env.DATABASE_HOST,
      port: Number(env.DATABASE_PORT || 5432),
      user: env.DATABASE_USERNAME,
      password: env.DATABASE_PASSWORD,
    };
    connection = new Client({ ...options, database: 'postgres' });
    await connection.connect();
    databaseName = `codex_authorization_${process.pid}_${Date.now()}`;
    await connection.query(`CREATE DATABASE "${databaseName}"`);
    db = new DataSource({
      type: 'postgres',
      ...options,
      username: options.user,
      database: databaseName,
      entities: [
        AdminUserEntity,
        AdminRoleEntity,
        AdminPermissionEntity,
        AdminAccountEntity,
        AdminSessionEntity,
      ],
      namingStrategy: new SnakeNamingStrategy(),
      synchronize: false,
    });
    await db.initialize();
    // Reconstruct the existing admin schema in the empty test database, excluding the new table.
    for (const metadata of db.entityMetadatas) {
      metadata.synchronize = metadata.tableName !== 'admin_assignable_roles';
    }
    await db.synchronize();
    const runner = db.createQueryRunner();
    await runner.connect();
    try {
      const migration = new AddAdminRoleDelegation1797062265134();
      await migration.up(runner);
      await migration.down(runner);
      await migration.up(runner);
    } finally {
      await runner.release();
    }

    const users = db.getRepository(AdminUserEntity);
    const roles = db.getRepository(AdminRoleEntity);
    const permissions = db.getRepository(AdminPermissionEntity);
    const permission = async (key: string) =>
      permissions.save(permissions.create({ key, name: key, group: 'Test' }));
    const ordinary = await Promise.all(
      [
        'read:ADMIN',
        'create:ADMIN',
        'update:ADMIN',
        'delete:ADMIN',
        'assignRoles:ADMIN',
        'create:ROLE',
        'update:ROLE',
        'delete:ROLE',
        'read:ROLE',
      ].map(permission),
    );
    superRole = await roles.save(
      roles.create({
        name: 'SUPER ADMIN',
        isSystem: true,
        permissionEntities: [await permission('manage:all')],
      }),
    );
    development = await roles.save(
      roles.create({ name: 'Development', permissionEntities: ordinary }),
    );
    management = await roles.save(
      roles.create({ name: 'Management', permissionEntities: [] }),
    );
    superUser = await users.save(
      users.create({
        firstName: 'Super',
        lastName: 'Admin',
        email: 'super@example.com',
        roles: [superRole],
        verifiedAt: new Date(),
      }),
    );
    secondSuper = await users.save(
      users.create({
        firstName: 'Second',
        lastName: 'Super',
        email: 'second@example.com',
        roles: [superRole],
        verifiedAt: new Date(),
      }),
    );
    service = new AdminUserService(
      users,
      db.getRepository(AdminAccountEntity),
      db.getRepository(AdminSessionEntity),
      roles,
      cache as any,
      recovery as any,
      email as any,
      db,
    );
    authService = new AdminAuthService(
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      users,
      db.getRepository(AdminAccountEntity),
      db.getRepository(AdminSessionEntity),
      {} as any,
      email as any,
      cache as any,
      sessions as any,
      {} as any,
      recovery as any,
      db,
    );
    const module = await Test.createTestingModule({
      controllers: [
        AdminUserController,
        AdminAuthenticationController,
        AdminRoleController,
      ],
      providers: [
        Reflector,
        CaslAbilityFactory,
        { provide: DataSource, useValue: db },
        { provide: AdminUserService, useValue: service },
        { provide: AdminAuthService, useValue: authService },
        {
          provide: AdminRoleService,
          useValue: new AdminRoleService(roles, permissions, cache as any),
        },
        { provide: AuthSessionService, useValue: sessions },
        { provide: AdminAccountRecoveryService, useValue: recovery },
        { provide: AdminTwoFactorService, useValue: {} },
        { provide: ConfigService, useValue: {} },
      ],
    })
      .overrideGuard(AdminAuthGuard)
      .useValue({
        async canActivate(execution: any) {
          const req = execution
            .switchToHttp()
            .getRequest() as AuthorizationRequest;
          const authorization = await context(
            id(req.headers['x-actor-id'] as string),
          );
          req.authorizationActor = authorization.actor;
          return true;
        },
      })
      .overrideGuard(ProdOnlyThrottleGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = module.createNestApplication();
    app.enableVersioning({ type: VersioningType.URI });
    app.useGlobalInterceptors(
      new ClassSerializerInterceptor(app.get(Reflector)),
    );
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();
  }, 30000);

  afterAll(async () => {
    await app?.close();
    if (db?.isInitialized) await db.destroy();
    if (connection) {
      if (databaseName)
        await connection.query(
          `DROP DATABASE IF EXISTS "${databaseName}" WITH (FORCE)`,
        );
      await connection.end();
    }
  });

  it('returns complete boolean capabilities in serialized list and detail responses', async () => {
    const listing = await request(app.getHttpServer())
      .get('/v1/admin-users')
      .set('x-actor-id', superUser.id)
      .expect(200);
    expect(listing.body.data).toHaveLength(2);
    for (const admin of listing.body.data) {
      expect(admin.capabilities).toEqual({
        update: true,
        delete: admin.id !== superUser.id,
        assignRoles: true,
        delegateRoles: true,
      });
    }
    const detail = await request(app.getHttpServer())
      .get(`/v1/admin-users/${superUser.id}`)
      .set('x-actor-id', superUser.id)
      .expect(200);
    expect(detail.body.capabilities).toEqual({
      update: true,
      delete: false,
      assignRoles: true,
      delegateRoles: true,
    });
  });

  it('enforces the SUPER -> A -> B -> C flow without forwarding delegation', async () => {
    const a = await service.create(
      createDto('a', [development.id, management.id]),
      await context(superUser.id),
    );
    await service.delegateRoles(
      id(a.id),
      [development.id, management.id],
      await context(superUser.id),
    );
    const actorA = await context(id(a.id));
    const b = await service.create(createDto('b', [development.id]), actorA);
    expect(b.assignableRoles).toEqual([]);
    // B has the assignment permission through Development but no delegation yet.
    await request(app.getHttpServer())
      .post('/v1/admin-users')
      .set('x-actor-id', b.id)
      .send(createDto('blocked', [development.id]))
      .expect(403);
    await service.delegateRoles(
      id(b.id),
      [development.id],
      await context(superUser.id),
    );
    await request(app.getHttpServer())
      .post('/v1/admin-users')
      .set('x-actor-id', b.id)
      .send(createDto('c', [development.id]))
      .expect(201);
    await request(app.getHttpServer())
      .post('/v1/admin-users')
      .set('x-actor-id', b.id)
      .send(createDto('escalation', [management.id]))
      .expect(403);
    await request(app.getHttpServer())
      .post('/v1/admin-users')
      .set('x-actor-id', b.id)
      .send(createDto('super-escalation', [superRole.id]))
      .expect(403);
    await request(app.getHttpServer())
      .put(`/v1/admin-users/${b.id}/role-delegation`)
      .set('x-actor-id', b.id)
      .send({ roleIds: [management.id] })
      .expect(403);
    await request(app.getHttpServer())
      .put(`/v1/admin-users/${b.id}/roles`)
      .set('x-actor-id', b.id)
      .send({ roleIds: [development.id, management.id] })
      .expect(403);
    await request(app.getHttpServer())
      .put(`/v1/admin-users/${b.id}`)
      .set('x-actor-id', b.id)
      .send({
        firstName: 'B',
        lastName: 'Admin',
        email: 'b@example.com',
        roleIds: [superRole.id],
      })
      .expect(400);
    await request(app.getHttpServer())
      .put(`/v1/admin-users/${a.id}/roles`)
      .set('x-actor-id', b.id)
      .send({ roleIds: [development.id] })
      .expect(403);
    await request(app.getHttpServer())
      .put(`/v1/admin-users/${superUser.id}`)
      .set('x-actor-id', b.id)
      .send({
        firstName: 'Taken',
        lastName: 'Over',
        email: 'taken@example.com',
      })
      .expect(403);
    await request(app.getHttpServer())
      .delete(`/v1/admin-users/${superUser.id}`)
      .set('x-actor-id', b.id)
      .expect(403);
    await request(app.getHttpServer())
      .put(`/v1/roles/${development.id}`)
      .set('x-actor-id', b.id)
      .send({ permissionIds: [superRole.permissionEntities[0].id] })
      .expect(403);
    const options = await request(app.getHttpServer())
      .get('/v1/admin-users/role-assignment-options')
      .set('x-actor-id', b.id)
      .expect(200);
    expect(options.body.map((r: any) => r.id)).toEqual([development.id]);
    const storedB = await db
      .getRepository(AdminUserEntity)
      .findOneByOrFail({ id: id(b.id) });
    expect(storedB.roles.map((r) => r.id)).toEqual([development.id]);

    // A stale in-flight context cannot reuse delegation revoked while it waited.
    const stale = await context(id(b.id));
    await service.delegateRoles(id(b.id), [], await context(superUser.id));
    await expect(
      service.create(createDto('stale', [development.id]), stale),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(
      await db
        .getRepository(AdminUserEntity)
        .existsBy({ email: 'stale@example.com' }),
    ).toBe(false);
  });

  it('protects the alternate registration endpoint', async () => {
    const a = await db
      .getRepository(AdminUserEntity)
      .findOneByOrFail({ email: 'a@example.com' });
    await request(app.getHttpServer())
      .post('/v1/auth/register')
      .set('x-actor-id', a.id)
      .send({
        first_name: 'Bad',
        last_name: 'Admin',
        email: 'register-super@example.com',
        password: 'Password@123',
        roleIds: [superRole.id],
      })
      .expect(403);
    expect(
      await db
        .getRepository(AdminUserEntity)
        .existsBy({ email: 'register-super@example.com' }),
    ).toBe(false);
    await request(app.getHttpServer())
      .post('/v1/auth/register')
      .set('x-actor-id', a.id)
      .send({
        first_name: 'Registered',
        last_name: 'Admin',
        email: 'registered@example.com',
        password: 'Password@123',
        roleIds: [development.id],
      })
      .expect(200);
    const registered = await db
      .getRepository(AdminUserEntity)
      .findOneByOrFail({ email: 'registered@example.com' });
    expect(registered.roles.map((role) => role.id)).toEqual([development.id]);
    expect(registered.assignableRoles).toEqual([]);
  });

  it('serializes concurrent demotions and prevents deleting the last SUPER through self-service', async () => {
    const result = await Promise.allSettled([
      service.assignRoles(
        superUser.id,
        [development.id],
        await context(superUser.id),
      ),
      service.assignRoles(
        secondSuper.id,
        [development.id],
        await context(secondSuper.id),
      ),
    ]);
    expect(result.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(result.filter((r) => r.status === 'rejected')).toHaveLength(1);
    const remaining = (await db.getRepository(AdminUserEntity).find()).find(
      (u) => u.roles.some((r) => r.id === superRole.id),
    )!;
    await expect(
      authService.selfDelete({ id: remaining.id } as any),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(
      (
        await db
          .getRepository(AdminUserEntity)
          .findOneByOrFail({ id: remaining.id })
      ).deletedAt,
    ).toBeNull();
  });
});
