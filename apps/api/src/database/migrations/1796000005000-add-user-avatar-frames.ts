import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddUserAvatarFrames1796000005000 implements MigrationInterface {
  name = 'AddUserAvatarFrames1796000005000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "user_avatar_frames" (
        "id" BIGSERIAL NOT NULL,
        "user_id" bigint NOT NULL,
        "frame_code" character varying(64) NOT NULL,
        "source" character varying(32) NOT NULL DEFAULT 'admin',
        "source_ref_id" character varying(64),
        "note" character varying(240),
        "expires_at" TIMESTAMP WITH TIME ZONE,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_user_avatar_frame_id" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_user_avatar_frames_user_frame" ON "user_avatar_frames" ("user_id", "frame_code")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_user_avatar_frames_user_id" ON "user_avatar_frames" ("user_id")`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_avatar_frames" ADD CONSTRAINT "FK_user_avatar_frames_user_id" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "user_avatar_frames" DROP CONSTRAINT "FK_user_avatar_frames_user_id"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_user_avatar_frames_user_id"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."UQ_user_avatar_frames_user_frame"`,
    );
    await queryRunner.query(`DROP TABLE "user_avatar_frames"`);
  }
}
