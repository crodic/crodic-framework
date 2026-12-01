import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateSeriesCharactersPostCharacters1796000001000 implements MigrationInterface {
  name = 'CreateSeriesCharactersPostCharacters1796000001000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'series_media_type_enum') THEN
          CREATE TYPE "public"."series_media_type_enum" AS ENUM('anime', 'game', 'manga', 'vtuber', 'movie', 'original', 'other');
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'entity_safety_rating_enum') THEN
          CREATE TYPE "public"."entity_safety_rating_enum" AS ENUM('safe', 'sensitive', 'r18', 'r18g');
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'entity_status_enum') THEN
          CREATE TYPE "public"."entity_status_enum" AS ENUM('active', 'pending', 'merged', 'banned');
        END IF;
      END $$;
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "series" (
        "id" BIGSERIAL NOT NULL,
        "slug" character varying(140) NOT NULL,
        "name" character varying(160) NOT NULL,
        "normalized_name" character varying(180) NOT NULL,
        "unaccented_name" character varying(180) NOT NULL,
        "media_type" "public"."series_media_type_enum" NOT NULL DEFAULT 'other',
        "poster_url" character varying(500),
        "banner_url" character varying(500),
        "translations" jsonb NOT NULL DEFAULT '{}',
        "aliases" jsonb NOT NULL DEFAULT '[]',
        "safety_rating" "public"."entity_safety_rating_enum" NOT NULL DEFAULT 'safe',
        "status" "public"."entity_status_enum" NOT NULL DEFAULT 'active',
        "is_official" boolean NOT NULL DEFAULT false,
        "characters_count" integer NOT NULL DEFAULT 0,
        "posts_count" integer NOT NULL DEFAULT 0,
        "deleted_at" TIMESTAMP WITH TIME ZONE,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_series_id" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "UQ_series_slug" ON "series" ("slug") WHERE "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "UQ_series_normalized_name" ON "series" ("normalized_name") WHERE "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_series_unaccented_name" ON "series" ("unaccented_name")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_series_status_posts" ON "series" ("status", "posts_count")`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "characters" (
        "id" BIGSERIAL NOT NULL,
        "series_id" bigint,
        "slug" character varying(140) NOT NULL,
        "name" character varying(160) NOT NULL,
        "normalized_name" character varying(180) NOT NULL,
        "unaccented_name" character varying(180) NOT NULL,
        "avatar_url" character varying(500),
        "banner_url" character varying(500),
        "translations" jsonb NOT NULL DEFAULT '{}',
        "aliases" jsonb NOT NULL DEFAULT '[]',
        "safety_rating" "public"."entity_safety_rating_enum" NOT NULL DEFAULT 'safe',
        "status" "public"."entity_status_enum" NOT NULL DEFAULT 'active',
        "is_official" boolean NOT NULL DEFAULT false,
        "posts_count" integer NOT NULL DEFAULT 0,
        "cosplayers_count" integer NOT NULL DEFAULT 0,
        "deleted_at" TIMESTAMP WITH TIME ZONE,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_character_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_characters_series_id" FOREIGN KEY ("series_id") REFERENCES "series"("id") ON DELETE SET NULL ON UPDATE NO ACTION
      )
    `);

    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "UQ_characters_slug" ON "characters" ("slug") WHERE "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "UQ_characters_series_normalized" ON "characters" ("series_id", "normalized_name") WHERE "deleted_at" IS NULL AND "series_id" IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "UQ_characters_standalone_normalized" ON "characters" ("normalized_name") WHERE "deleted_at" IS NULL AND "series_id" IS NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_characters_unaccented_name" ON "characters" ("unaccented_name")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_characters_series_id" ON "characters" ("series_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_characters_status_posts" ON "characters" ("status", "posts_count")`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "post_characters" (
        "id" BIGSERIAL NOT NULL,
        "post_id" bigint NOT NULL,
        "character_id" bigint NOT NULL,
        "is_primary" boolean NOT NULL DEFAULT false,
        "sort_order" smallint NOT NULL DEFAULT 0,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_post_character_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_post_characters_post_id" FOREIGN KEY ("post_id") REFERENCES "posts"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "FK_post_characters_character_id" FOREIGN KEY ("character_id") REFERENCES "characters"("id") ON DELETE CASCADE ON UPDATE NO ACTION
      )
    `);

    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "UQ_post_characters_post_char" ON "post_characters" ("post_id", "character_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_post_characters_character_id" ON "post_characters" ("character_id")`,
    );

    await queryRunner.query(
      `ALTER TABLE "posts" ADD COLUMN IF NOT EXISTS "series_id" bigint`,
    );
    await queryRunner.query(
      `ALTER TABLE "posts" ADD COLUMN IF NOT EXISTS "primary_character_id" bigint`,
    );
    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'FK_posts_series_id') THEN
          ALTER TABLE "posts" ADD CONSTRAINT "FK_posts_series_id" FOREIGN KEY ("series_id") REFERENCES "series"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'FK_posts_primary_character_id') THEN
          ALTER TABLE "posts" ADD CONSTRAINT "FK_posts_primary_character_id" FOREIGN KEY ("primary_character_id") REFERENCES "characters"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
        END IF;
      END $$;
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_posts_series_published" ON "posts" ("series_id", "published_at")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_posts_primary_character_published" ON "posts" ("primary_character_id", "published_at")`,
    );

    await queryRunner.query(
      `ALTER TABLE "cosplayer_characters" ADD COLUMN IF NOT EXISTS "character_id" bigint`,
    );
    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'FK_cosplayer_characters_character_id') THEN
          ALTER TABLE "cosplayer_characters" ADD CONSTRAINT "FK_cosplayer_characters_character_id" FOREIGN KEY ("character_id") REFERENCES "characters"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
        END IF;
      END $$;
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_cosplayer_characters_character_id" ON "cosplayer_characters" ("character_id")`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "UQ_cosplayer_characters_user_character_id" ON "cosplayer_characters" ("user_id", "character_id") WHERE "character_id" IS NOT NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX IF EXISTS "public"."UQ_cosplayer_characters_user_character_id"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "public"."IDX_cosplayer_characters_character_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cosplayer_characters" DROP CONSTRAINT IF EXISTS "FK_cosplayer_characters_character_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "cosplayer_characters" DROP COLUMN IF EXISTS "character_id"`,
    );

    await queryRunner.query(
      `DROP INDEX IF EXISTS "public"."IDX_posts_primary_character_published"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "public"."IDX_posts_series_published"`,
    );
    await queryRunner.query(
      `ALTER TABLE "posts" DROP CONSTRAINT IF EXISTS "FK_posts_primary_character_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "posts" DROP CONSTRAINT IF EXISTS "FK_posts_series_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "posts" DROP COLUMN IF EXISTS "primary_character_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "posts" DROP COLUMN IF EXISTS "series_id"`,
    );

    await queryRunner.query(`DROP TABLE IF EXISTS "post_characters"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "characters"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "series"`);
  }
}
