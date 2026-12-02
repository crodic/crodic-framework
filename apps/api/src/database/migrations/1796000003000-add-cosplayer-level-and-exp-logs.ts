import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCosplayerLevelAndExpLogs1796000003000 implements MigrationInterface {
  name = 'AddCosplayerLevelAndExpLogs1796000003000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "cosplayer_profiles" ADD "exp" integer NOT NULL DEFAULT 0`,
    );
    await queryRunner.query(
      `ALTER TABLE "cosplayer_profiles" ADD "level" smallint NOT NULL DEFAULT 1`,
    );
    await queryRunner.query(
      `ALTER TABLE "cosplayer_profiles" ADD "equipped_frame_code" character varying(64)`,
    );

    await queryRunner.query(`
      CREATE TABLE "cosplayer_exp_logs" (
        "id" BIGSERIAL NOT NULL,
        "user_id" bigint NOT NULL,
        "action" character varying(64) NOT NULL,
        "points" integer NOT NULL,
        "idempotency_key" character varying(160) NOT NULL,
        "reference_id" character varying(64),
        "revoked" boolean NOT NULL DEFAULT false,
        "revoked_at" TIMESTAMP WITH TIME ZONE,
        "metadata" jsonb NOT NULL DEFAULT '{}',
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_cosplayer_exp_log_id" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_cosplayer_exp_logs_idempotency" ON "cosplayer_exp_logs" ("idempotency_key")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_cosplayer_exp_logs_user_action_created" ON "cosplayer_exp_logs" ("user_id", "action", "created_at")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_cosplayer_exp_logs_action_ref" ON "cosplayer_exp_logs" ("action", "reference_id")`,
    );
    await queryRunner.query(
      `ALTER TABLE "cosplayer_exp_logs" ADD CONSTRAINT "FK_cosplayer_exp_logs_user_id" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "cosplayer_exp_logs" DROP CONSTRAINT "FK_cosplayer_exp_logs_user_id"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_cosplayer_exp_logs_action_ref"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_cosplayer_exp_logs_user_action_created"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."UQ_cosplayer_exp_logs_idempotency"`,
    );
    await queryRunner.query(`DROP TABLE "cosplayer_exp_logs"`);

    await queryRunner.query(
      `ALTER TABLE "cosplayer_profiles" DROP COLUMN "equipped_frame_code"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cosplayer_profiles" DROP COLUMN "level"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cosplayer_profiles" DROP COLUMN "exp"`,
    );
  }
}
