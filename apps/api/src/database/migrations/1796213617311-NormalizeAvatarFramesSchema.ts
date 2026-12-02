import { MigrationInterface, QueryRunner } from 'typeorm';

export class NormalizeAvatarFramesSchema1796213617311 implements MigrationInterface {
  name = 'NormalizeAvatarFramesSchema1796213617311';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
          UPDATE "avatar_frames"
          SET "image_url" = '/frames/' || COALESCE(NULLIF(BTRIM("svg_preset"), ''), NULLIF(BTRIM("code"), ''), 'lv1_spark') || '.svg'
          WHERE "image_url" IS NULL OR BTRIM("image_url") = ''
        `);
    await queryRunner.query(`
          UPDATE "avatar_frames"
          SET "scale_ratio" = 1.45
          WHERE "image_url" LIKE '/frames/%'
        `);
    await queryRunner.query(`
          UPDATE "cosplayer_level_configs" lc
          SET "frame_id" = af."id"
          FROM "avatar_frames" af
          WHERE lc."frame_id" IS NULL AND lc."frame_code" = af."code"
        `);
    await queryRunner.query(`
          UPDATE "cosplayer_profiles" cp
          SET "equipped_frame_id" = af."id"
          FROM "avatar_frames" af
          WHERE cp."equipped_frame_id" IS NULL AND cp."equipped_frame_code" = af."code"
        `);
    await queryRunner.query(`
          UPDATE "user_avatar_frames" uaf
          SET "frame_id" = af."id"
          FROM "avatar_frames" af
          WHERE uaf."frame_id" IS NULL AND uaf."frame_code" = af."code"
        `);
    await queryRunner.query(
      `DELETE FROM "user_avatar_frames" WHERE "frame_id" IS NULL`,
    );

    await queryRunner.query(`DROP INDEX "public"."UQ_avatar_frames_code"`);
    await queryRunner.query(
      `DROP INDEX "public"."UQ_user_avatar_frames_user_frame"`,
    );
    await queryRunner.query(
      `ALTER TABLE "avatar_frames" DROP COLUMN "is_animated"`,
    );
    await queryRunner.query(`ALTER TABLE "avatar_frames" DROP COLUMN "code"`);
    await queryRunner.query(
      `ALTER TABLE "avatar_frames" DROP COLUMN "name_key"`,
    );
    await queryRunner.query(
      `ALTER TABLE "avatar_frames" DROP COLUMN "svg_preset"`,
    );
    await queryRunner.query(
      `ALTER TABLE "avatar_frames" DROP COLUMN "svg_code"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cosplayer_profiles" DROP COLUMN "equipped_frame_code"`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_avatar_frames" DROP COLUMN "frame_code"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cosplayer_level_configs" DROP COLUMN "frame_code"`,
    );
    await queryRunner.query(
      `ALTER TABLE "avatar_frames" ALTER COLUMN "image_url" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "avatar_frames" ALTER COLUMN "scale_ratio" SET DEFAULT '1.45'`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_avatar_frames" DROP CONSTRAINT "FK_user_avatar_frames_frame_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_avatar_frames" ALTER COLUMN "frame_id" SET NOT NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_user_avatar_frames_user_frame" ON "user_avatar_frames" ("user_id", "frame_id") `,
    );
    await queryRunner.query(
      `ALTER TABLE "user_avatar_frames" ADD CONSTRAINT "FK_user_avatar_frames_frame_id" FOREIGN KEY ("frame_id") REFERENCES "avatar_frames"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "user_avatar_frames" DROP CONSTRAINT "FK_user_avatar_frames_frame_id"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."UQ_user_avatar_frames_user_frame"`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_avatar_frames" ALTER COLUMN "frame_id" DROP NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_avatar_frames" ADD CONSTRAINT "FK_user_avatar_frames_frame_id" FOREIGN KEY ("frame_id") REFERENCES "avatar_frames"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "avatar_frames" ALTER COLUMN "scale_ratio" SET DEFAULT '1.3'`,
    );
    await queryRunner.query(
      `ALTER TABLE "avatar_frames" ALTER COLUMN "image_url" DROP NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "cosplayer_level_configs" ADD "frame_code" character varying(64)`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_avatar_frames" ADD "frame_code" character varying(64)`,
    );
    await queryRunner.query(
      `ALTER TABLE "cosplayer_profiles" ADD "equipped_frame_code" character varying(64)`,
    );
    await queryRunner.query(`ALTER TABLE "avatar_frames" ADD "svg_code" text`);
    await queryRunner.query(
      `ALTER TABLE "avatar_frames" ADD "svg_preset" character varying(64)`,
    );
    await queryRunner.query(
      `ALTER TABLE "avatar_frames" ADD "name_key" character varying(64)`,
    );
    await queryRunner.query(
      `ALTER TABLE "avatar_frames" ADD "code" character varying(64)`,
    );
    await queryRunner.query(
      `UPDATE "avatar_frames" SET "code" = 'frame_' || "id" WHERE "code" IS NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "avatar_frames" ALTER COLUMN "code" SET NOT NULL`,
    );
    await queryRunner.query(
      `UPDATE "user_avatar_frames" uaf SET "frame_code" = COALESCE(af."code", 'frame_' || uaf."frame_id") FROM "avatar_frames" af WHERE uaf."frame_id" = af."id"`,
    );
    await queryRunner.query(
      `UPDATE "user_avatar_frames" SET "frame_code" = 'frame_' || COALESCE("frame_id"::text, "id"::text) WHERE "frame_code" IS NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_avatar_frames" ALTER COLUMN "frame_code" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "avatar_frames" ADD "is_animated" boolean NOT NULL DEFAULT false`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_user_avatar_frames_user_frame" ON "user_avatar_frames" ("user_id", "frame_code") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_avatar_frames_code" ON "avatar_frames" ("code") `,
    );
  }
}
