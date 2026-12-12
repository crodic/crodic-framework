import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAdminRoleDelegation1797062265134 implements MigrationInterface {
  name = 'AddAdminRoleDelegation1797062265134';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "admin_assignable_roles" ("admin_user_id" bigint NOT NULL, "admin_role_id" bigint NOT NULL, CONSTRAINT "PK_50f02df2182e8a8651d02c928ca" PRIMARY KEY ("admin_user_id", "admin_role_id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_d117764e5ae74c2489ffe78a98" ON "admin_assignable_roles" ("admin_user_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_9e281f72c44ebb8d8c6c7dce68" ON "admin_assignable_roles" ("admin_role_id") `,
    );
    await queryRunner.query(
      `ALTER TABLE "admin_assignable_roles" ADD CONSTRAINT "FK_d117764e5ae74c2489ffe78a98d" FOREIGN KEY ("admin_user_id") REFERENCES "admin_users"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "admin_assignable_roles" ADD CONSTRAINT "FK_9e281f72c44ebb8d8c6c7dce68c" FOREIGN KEY ("admin_role_id") REFERENCES "admin_roles"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "admin_assignable_roles" DROP CONSTRAINT "FK_9e281f72c44ebb8d8c6c7dce68c"`,
    );
    await queryRunner.query(
      `ALTER TABLE "admin_assignable_roles" DROP CONSTRAINT "FK_d117764e5ae74c2489ffe78a98d"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_9e281f72c44ebb8d8c6c7dce68"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_d117764e5ae74c2489ffe78a98"`,
    );
    await queryRunner.query(`DROP TABLE "admin_assignable_roles"`);
  }
}
