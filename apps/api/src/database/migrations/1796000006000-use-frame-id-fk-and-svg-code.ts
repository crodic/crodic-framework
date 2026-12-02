import { MigrationInterface, QueryRunner } from 'typeorm';
import { KOSUME_DEFAULT_FRAME_SVGS } from '../../api/cosplayer/constants/cosplayer-frame-svgs.constant';

export class UseFrameIdFkAndSvgCode1796000006000 implements MigrationInterface {
  name = 'UseFrameIdFkAndSvgCode1796000006000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1. Add svg_code to avatar_frames
    await queryRunner.query(`ALTER TABLE "avatar_frames" ADD "svg_code" text`);

    // 2. Add frame_id FK to cosplayer_level_configs
    await queryRunner.query(
      `ALTER TABLE "cosplayer_level_configs" ADD "frame_id" bigint`,
    );
    await queryRunner.query(
      `ALTER TABLE "cosplayer_level_configs" ADD CONSTRAINT "FK_cosplayer_level_configs_frame_id" FOREIGN KEY ("frame_id") REFERENCES "avatar_frames"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );

    // 3. Add frame_id FK to user_avatar_frames
    await queryRunner.query(
      `ALTER TABLE "user_avatar_frames" ADD "frame_id" bigint`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_avatar_frames" ADD CONSTRAINT "FK_user_avatar_frames_frame_id" FOREIGN KEY ("frame_id") REFERENCES "avatar_frames"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );

    // 4. Add equipped_frame_id FK to cosplayer_profiles
    await queryRunner.query(
      `ALTER TABLE "cosplayer_profiles" ADD "equipped_frame_id" bigint`,
    );
    await queryRunner.query(
      `ALTER TABLE "cosplayer_profiles" ADD CONSTRAINT "FK_cosplayer_profiles_equipped_frame_id" FOREIGN KEY ("equipped_frame_id") REFERENCES "avatar_frames"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );

    // 5. Backfill frame_id & equipped_frame_id from existing codes
    await queryRunner.query(`
      UPDATE "cosplayer_level_configs" clc
      SET "frame_id" = af."id"
      FROM "avatar_frames" af
      WHERE clc."frame_code" = af."code" AND clc."frame_id" IS NULL
    `);
    await queryRunner.query(`
      UPDATE "user_avatar_frames" uaf
      SET "frame_id" = af."id"
      FROM "avatar_frames" af
      WHERE uaf."frame_code" = af."code" AND uaf."frame_id" IS NULL
    `);
    await queryRunner.query(`
      UPDATE "cosplayer_profiles" cp
      SET "equipped_frame_id" = af."id"
      FROM "avatar_frames" af
      WHERE cp."equipped_frame_code" = af."code" AND cp."equipped_frame_id" IS NULL
    `);

    // 6. Seed animated Kosume SVG code directly into avatar_frames
    for (const [code, svg] of Object.entries(KOSUME_DEFAULT_FRAME_SVGS)) {
      await queryRunner.query(
        `UPDATE "avatar_frames" SET "svg_code" = $1 WHERE "code" = $2`,
        [svg, code],
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "cosplayer_profiles" DROP CONSTRAINT "FK_cosplayer_profiles_equipped_frame_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cosplayer_profiles" DROP COLUMN "equipped_frame_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_avatar_frames" DROP CONSTRAINT "FK_user_avatar_frames_frame_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_avatar_frames" DROP COLUMN "frame_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cosplayer_level_configs" DROP CONSTRAINT "FK_cosplayer_level_configs_frame_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cosplayer_level_configs" DROP COLUMN "frame_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "avatar_frames" DROP COLUMN "svg_code"`,
    );
  }
}
