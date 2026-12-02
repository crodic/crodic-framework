import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAvatarFramesAndLevelConfigs1796000004000 implements MigrationInterface {
  name = 'AddAvatarFramesAndLevelConfigs1796000004000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "avatar_frames" (
        "id" BIGSERIAL NOT NULL,
        "code" character varying(64) NOT NULL,
        "name" character varying(120) NOT NULL,
        "name_key" character varying(64),
        "svg_preset" character varying(64),
        "image_url" text,
        "is_animated" boolean NOT NULL DEFAULT false,
        "scale_ratio" double precision NOT NULL DEFAULT '1.3',
        "is_active" boolean NOT NULL DEFAULT true,
        "sort_order" integer NOT NULL DEFAULT 0,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_avatar_frame_id" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_avatar_frames_code" ON "avatar_frames" ("code")`,
    );

    await queryRunner.query(`
      CREATE TABLE "cosplayer_level_configs" (
        "id" BIGSERIAL NOT NULL,
        "level" smallint NOT NULL,
        "min_exp" integer NOT NULL DEFAULT 0,
        "title" character varying(120) NOT NULL,
        "title_key" character varying(64),
        "frame_code" character varying(64),
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_cosplayer_level_config_id" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_cosplayer_level_configs_level" ON "cosplayer_level_configs" ("level")`,
    );

    // Seed default 10 Kosume Butterfly Mascot frames
    await queryRunner.query(`
      INSERT INTO "avatar_frames" ("code", "name", "name_key", "svg_preset", "is_animated", "scale_ratio", "is_active", "sort_order")
      VALUES
        ('lv1_spark', 'Vòng Sao Khởi Đầu', 'lv1Spark', 'lv1_spark', false, 1.24, true, 1),
        ('lv2_rose', 'Nơ Hồng Kosume', 'lv2Rose', 'lv2_rose', false, 1.26, true, 2),
        ('lv3_violet', 'Huy Hiệu Tím Hoàng Gia', 'lv3Violet', 'lv3_violet', false, 1.28, true, 3),
        ('lv4_crystal', 'Mầm Pha Lê', 'lv4Crystal', 'lv4_crystal', false, 1.3, true, 4),
        ('lv5_prism', 'Lăng Kính Cyan', 'lv5Prism', 'lv5_prism', false, 1.32, true, 5),
        ('lv6_chrysalis', 'Kén Bướm Ánh Kim', 'lv6Chrysalis', 'lv6_chrysalis', true, 1.34, true, 6),
        ('lv7_papillon', 'Đôi Cánh Papillon', 'lv7Papillon', 'lv7_papillon', true, 1.36, true, 7),
        ('lv8_celestial', 'Bướm Thiên Hà', 'lv8Celestial', 'lv8_celestial', true, 1.36, true, 8),
        ('lv9_seraph', 'Nữ Bá Tước Bướm', 'lv9Seraph', 'lv9_seraph', true, 1.38, true, 9),
        ('lv10_sovereign', 'Vương Miện Kosume', 'lv10Sovereign', 'lv10_sovereign', true, 1.4, true, 10)
      ON CONFLICT ("code") DO NOTHING
    `);

    // Seed default 10 level configs
    await queryRunner.query(`
      INSERT INTO "cosplayer_level_configs" ("level", "min_exp", "title", "title_key", "frame_code")
      VALUES
        (1, 0, 'Tân Binh', 'novice', 'lv1_spark'),
        (2, 100, 'Học Việc', 'apprentice', 'lv2_rose'),
        (3, 300, 'Ngôi Sao Mới', 'risingStar', 'lv3_violet'),
        (4, 650, 'Nghệ Nhân', 'artisan', 'lv4_crystal'),
        (5, 1200, 'Dệt Ánh Sáng', 'prismWeaver', 'lv5_prism'),
        (6, 2000, 'Tỏa Sáng', 'luminary', 'lv6_chrysalis'),
        (7, 3200, 'Cánh Bướm Tinh Anh', 'papillonAce', 'lv7_papillon'),
        (8, 5000, 'Đại Sư', 'grandmaster', 'lv8_celestial'),
        (9, 7500, 'Biểu Tượng Huyền Thoại', 'mythicIcon', 'lv9_seraph'),
        (10, 11000, 'Nữ Hoàng Kosume', 'celestialSovereign', 'lv10_sovereign')
      ON CONFLICT ("level") DO NOTHING
    `);

    // Seed cosplayer_max_level setting
    await queryRunner.query(`
      INSERT INTO "settings" ("key", "value")
      VALUES ('cosplayer_max_level', '10'::jsonb)
      ON CONFLICT ("key") DO NOTHING
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DELETE FROM "settings" WHERE "key" = 'cosplayer_max_level'`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."UQ_cosplayer_level_configs_level"`,
    );
    await queryRunner.query(`DROP TABLE "cosplayer_level_configs"`);
    await queryRunner.query(`DROP INDEX "public"."UQ_avatar_frames_code"`);
    await queryRunner.query(`DROP TABLE "avatar_frames"`);
  }
}
