import { MigrationInterface, QueryRunner } from 'typeorm';

export class MigrateTagsAndPostsToSeriesCharacters1796000002000 implements MigrationInterface {
  name = 'MigrateTagsAndPostsToSeriesCharacters1796000002000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // 1. Clean up deprecated Japanese locale rows from tag tables
    await queryRunner.query(`
      DELETE FROM "tag_translations" WHERE "locale" IN ('jp', 'ja');
      DELETE FROM "tag_encyclopedias" WHERE "locale" IN ('jp', 'ja');
      DELETE FROM "tag_aliases" WHERE "locale" IN ('jp', 'ja');
    `);

    // 2. Replace Sparkles icon in tag_categories (UI icon policy compliance)
    await queryRunner.query(`
      UPDATE "tag_categories"
      SET "icon" = 'BookOpen'
      WHERE "icon" = 'Sparkles';
    `);

    // 3. Migrate copyright tags, character tags, misclassified character tags (like #Yixuan),
    //    posts, and cosplayer_characters into canonical series & characters tables
    await queryRunner.query(`
      DO $$
      DECLARE
        t_rec RECORD;
        p_rec RECORD;
        cc_rec RECORD;
        dup_rec RECORD;
        v_series_id BIGINT;
        v_char_id BIGINT;
        v_slug VARCHAR(140);
        v_norm VARCHAR(180);
        v_clean_name VARCHAR(160);
        v_clean_series VARCHAR(160);
        v_series_norm VARCHAR(180);
        v_translations JSONB;
        v_aliases JSONB;
        v_poster VARCHAR(500);
      BEGIN
        -- 3a. Migrate tags with category = 'copyright' into series
        FOR t_rec IN
          SELECT * FROM "tags"
          WHERE "deleted_at" IS NULL AND "category" = 'copyright'
          ORDER BY "id" ASC
        LOOP
          SELECT COALESCE(
            jsonb_object_agg(
              sub.loc,
              jsonb_strip_nulls(jsonb_build_object(
                'name', sub.tr_name,
                'summary', sub.summary,
                'wiki', sub.body
              ))
            ),
            '{}'::jsonb
          )
          INTO v_translations
          FROM (
            SELECT
              COALESCE(tt.locale, te.locale) AS loc,
              MAX(tt.translated_name) AS tr_name,
              MAX(COALESCE(NULLIF(tt.short_summary, ''), te.summary)) AS summary,
              MAX(te.body) AS body
            FROM "tag_translations" tt
            FULL OUTER JOIN "tag_encyclopedias" te
              ON te.tag_id = tt.tag_id AND te.locale = tt.locale
            WHERE COALESCE(tt.tag_id, te.tag_id) = t_rec.id
              AND COALESCE(tt.locale, te.locale) IN ('vi', 'en')
            GROUP BY COALESCE(tt.locale, te.locale)
          ) sub;

          SELECT COALESCE(jsonb_agg(DISTINCT ta.alias_name), '[]'::jsonb)
          INTO v_aliases
          FROM "tag_aliases" ta
          WHERE ta.tag_id = t_rec.id;

          SELECT COALESCE(
            (SELECT te.featured_image_url FROM "tag_encyclopedias" te WHERE te.tag_id = t_rec.id AND te.featured_image_url IS NOT NULL ORDER BY CASE WHEN te.locale = 'en' THEN 0 ELSE 1 END LIMIT 1),
            (SELECT f.url FROM "tag_encyclopedias" te JOIN "files" f ON f.id = te.featured_file_id WHERE te.tag_id = t_rec.id LIMIT 1)
          ) INTO v_poster;

          INSERT INTO "series" (
            "slug", "name", "normalized_name", "unaccented_name",
            "media_type", "poster_url", "translations", "aliases",
            "safety_rating", "status", "is_official", "created_at", "updated_at"
          )
          VALUES (
            t_rec.slug,
            t_rec.name,
            t_rec.normalized_name,
            t_rec.unaccented_name,
            'other',
            v_poster,
            COALESCE(v_translations, '{}'::jsonb),
            COALESCE(v_aliases, '[]'::jsonb),
            t_rec.safety_rating::text::entity_safety_rating_enum,
            t_rec.status::text::entity_status_enum,
            t_rec.is_official,
            t_rec.created_at,
            t_rec.updated_at
          )
          ON CONFLICT ("normalized_name") WHERE "deleted_at" IS NULL DO NOTHING;
        END LOOP;

        -- 3b. Ensure series exist for all distinct fandom_name / series_name in posts and cosplayer_characters
        FOR p_rec IN
          SELECT DISTINCT TRIM(name_val) AS raw_name
          FROM (
            SELECT "fandom_name" AS name_val FROM "posts" WHERE "deleted_at" IS NULL AND "fandom_name" IS NOT NULL
            UNION
            SELECT "series_name" AS name_val FROM "cosplayer_characters" WHERE "series_name" IS NOT NULL
          ) s
          WHERE TRIM(name_val) != '' AND LOWER(TRIM(name_val)) != 'original'
        LOOP
          v_norm := LOWER(REGEXP_REPLACE(TRIM(p_rec.raw_name), '\\s+', ' ', 'g'));
          SELECT "id" INTO v_series_id FROM "series" WHERE "normalized_name" = v_norm AND "deleted_at" IS NULL LIMIT 1;

          IF v_series_id IS NULL THEN
            v_slug := TRIM(BOTH '-' FROM REGEXP_REPLACE(LOWER(p_rec.raw_name), '[^a-z0-9]+', '-', 'g'));
            IF v_slug = '' THEN
              v_slug := 'series-' || EXTRACT(EPOCH FROM NOW())::BIGINT::TEXT;
            END IF;
            IF EXISTS (SELECT 1 FROM "series" WHERE "slug" = v_slug AND "deleted_at" IS NULL) THEN
              v_slug := v_slug || '-' || SUBSTR(MD5(v_norm), 1, 5);
            END IF;

            INSERT INTO "series" (
              "slug", "name", "normalized_name", "unaccented_name", "media_type"
            ) VALUES (
              v_slug, LEFT(p_rec.raw_name, 160), LEFT(v_norm, 180), LEFT(v_norm, 180), 'other'
            )
            ON CONFLICT ("normalized_name") WHERE "deleted_at" IS NULL DO NOTHING;
          END IF;
        END LOOP;

        -- 3c. Migrate tags with category = 'character' OR misclassified general tags matching character_name
        FOR t_rec IN
          SELECT t.*
          FROM "tags" t
          WHERE t.deleted_at IS NULL
            AND (
              t.category = 'character'
              OR EXISTS (
                SELECT 1 FROM "posts" p
                WHERE p.deleted_at IS NULL
                  AND p.character_name IS NOT NULL
                  AND LOWER(TRIM(p.character_name)) = t.normalized_name
              )
              OR EXISTS (
                SELECT 1 FROM "cosplayer_characters" cc
                WHERE cc.character_name IS NOT NULL
                  AND LOWER(TRIM(cc.character_name)) = t.normalized_name
              )
            )
          ORDER BY t.id ASC
        LOOP
          -- Find parent series via tag_relations (hierarchy) or via posts.fandom_name
          v_series_id := NULL;
          SELECT s.id INTO v_series_id
          FROM "tag_relations" tr
          JOIN "tags" parent_tag ON parent_tag.id = tr.source_tag_id
          JOIN "series" s ON s.normalized_name = parent_tag.normalized_name AND s.deleted_at IS NULL
          WHERE tr.target_tag_id = t_rec.id AND tr.relation_type = 'hierarchy'
          LIMIT 1;

          IF v_series_id IS NULL THEN
            SELECT s.id INTO v_series_id
            FROM "posts" p
            JOIN "series" s ON s.normalized_name = LOWER(REGEXP_REPLACE(TRIM(p.fandom_name), '\\s+', ' ', 'g')) AND s.deleted_at IS NULL
            WHERE p.deleted_at IS NULL
              AND (p.character_tag_id = t_rec.id OR LOWER(TRIM(p.character_name)) = t_rec.normalized_name)
              AND p.fandom_name IS NOT NULL
              AND LOWER(TRIM(p.fandom_name)) != 'original'
            LIMIT 1;
          END IF;

          SELECT COALESCE(
            jsonb_object_agg(
              sub.loc,
              jsonb_strip_nulls(jsonb_build_object(
                'name', sub.tr_name,
                'summary', sub.summary,
                'wiki', sub.body
              ))
            ),
            '{}'::jsonb
          )
          INTO v_translations
          FROM (
            SELECT
              COALESCE(tt.locale, te.locale) AS loc,
              MAX(tt.translated_name) AS tr_name,
              MAX(COALESCE(NULLIF(tt.short_summary, ''), te.summary)) AS summary,
              MAX(te.body) AS body
            FROM "tag_translations" tt
            FULL OUTER JOIN "tag_encyclopedias" te
              ON te.tag_id = tt.tag_id AND te.locale = tt.locale
            WHERE COALESCE(tt.tag_id, te.tag_id) = t_rec.id
              AND COALESCE(tt.locale, te.locale) IN ('vi', 'en')
            GROUP BY COALESCE(tt.locale, te.locale)
          ) sub;

          SELECT COALESCE(jsonb_agg(DISTINCT ta.alias_name), '[]'::jsonb)
          INTO v_aliases
          FROM "tag_aliases" ta
          WHERE ta.tag_id = t_rec.id;

          SELECT COALESCE(
            (SELECT te.featured_image_url FROM "tag_encyclopedias" te WHERE te.tag_id = t_rec.id AND te.featured_image_url IS NOT NULL ORDER BY CASE WHEN te.locale = 'en' THEN 0 ELSE 1 END LIMIT 1),
            (SELECT f.url FROM "tag_encyclopedias" te JOIN "files" f ON f.id = te.featured_file_id WHERE te.tag_id = t_rec.id LIMIT 1)
          ) INTO v_poster;

          v_slug := t_rec.slug;
          IF EXISTS (SELECT 1 FROM "characters" WHERE "slug" = v_slug AND "deleted_at" IS NULL) THEN
            v_slug := v_slug || '-' || SUBSTR(MD5(t_rec.normalized_name || COALESCE(v_series_id::text, '')), 1, 5);
          END IF;

          IF v_series_id IS NOT NULL THEN
            INSERT INTO "characters" (
              "series_id", "slug", "name", "normalized_name", "unaccented_name",
              "avatar_url", "translations", "aliases",
              "safety_rating", "status", "is_official", "created_at", "updated_at"
            ) VALUES (
              v_series_id, v_slug, t_rec.name, t_rec.normalized_name, t_rec.unaccented_name,
              v_poster, COALESCE(v_translations, '{}'::jsonb), COALESCE(v_aliases, '[]'::jsonb),
              t_rec.safety_rating::text::entity_safety_rating_enum,
              t_rec.status::text::entity_status_enum,
              t_rec.is_official, t_rec.created_at, t_rec.updated_at
            )
            ON CONFLICT ("series_id", "normalized_name") WHERE "deleted_at" IS NULL DO NOTHING;
          ELSIF NOT EXISTS (
            SELECT 1 FROM "characters"
            WHERE "series_id" IS NULL AND "normalized_name" = t_rec.normalized_name AND "deleted_at" IS NULL
          ) THEN
            INSERT INTO "characters" (
              "series_id", "slug", "name", "normalized_name", "unaccented_name",
              "avatar_url", "translations", "aliases",
              "safety_rating", "status", "is_official", "created_at", "updated_at"
            ) VALUES (
              NULL, v_slug, t_rec.name, t_rec.normalized_name, t_rec.unaccented_name,
              v_poster, COALESCE(v_translations, '{}'::jsonb), COALESCE(v_aliases, '[]'::jsonb),
              t_rec.safety_rating::text::entity_safety_rating_enum,
              t_rec.status::text::entity_status_enum,
              t_rec.is_official, t_rec.created_at, t_rec.updated_at
            );
          END IF;
        END LOOP;

        -- 3d. Link posts -> series_id, primary_character_id, and post_characters
        FOR p_rec IN
          SELECT "id", "character_name", "fandom_name"
          FROM "posts"
          WHERE "deleted_at" IS NULL
          ORDER BY "id" ASC
        LOOP
          v_series_id := NULL;
          v_char_id := NULL;

          IF p_rec.fandom_name IS NOT NULL AND TRIM(p_rec.fandom_name) != '' AND LOWER(TRIM(p_rec.fandom_name)) != 'original' THEN
            v_series_norm := LOWER(REGEXP_REPLACE(TRIM(p_rec.fandom_name), '\\s+', ' ', 'g'));
            SELECT "id" INTO v_series_id FROM "series" WHERE "normalized_name" = v_series_norm AND "deleted_at" IS NULL LIMIT 1;
          END IF;

          IF p_rec.character_name IS NOT NULL AND TRIM(p_rec.character_name) != '' THEN
            v_clean_name := TRIM(p_rec.character_name);
            v_norm := LOWER(REGEXP_REPLACE(v_clean_name, '\\s+', ' ', 'g'));

            IF v_series_id IS NOT NULL THEN
              SELECT "id" INTO v_char_id FROM "characters"
              WHERE "series_id" = v_series_id AND "normalized_name" = v_norm AND "deleted_at" IS NULL LIMIT 1;
            END IF;

            IF v_char_id IS NULL THEN
              SELECT "id" INTO v_char_id FROM "characters"
              WHERE "normalized_name" = v_norm AND "deleted_at" IS NULL
              ORDER BY CASE WHEN "series_id" IS NULL THEN 1 ELSE 0 END, "id" ASC
              LIMIT 1;
            END IF;

            IF v_char_id IS NULL THEN
              v_slug := TRIM(BOTH '-' FROM REGEXP_REPLACE(LOWER(v_clean_name), '[^a-z0-9]+', '-', 'g'));
              IF v_slug = '' THEN
                v_slug := 'char-' || EXTRACT(EPOCH FROM NOW())::BIGINT::TEXT;
              END IF;
              IF EXISTS (SELECT 1 FROM "characters" WHERE "slug" = v_slug AND "deleted_at" IS NULL) THEN
                v_slug := v_slug || '-' || SUBSTR(MD5(v_norm || COALESCE(v_series_id::text, '')), 1, 5);
              END IF;

              INSERT INTO "characters" (
                "series_id", "slug", "name", "normalized_name", "unaccented_name"
              ) VALUES (
                v_series_id, v_slug, LEFT(v_clean_name, 160), LEFT(v_norm, 180), LEFT(v_norm, 180)
              ) RETURNING "id" INTO v_char_id;
            END IF;

            INSERT INTO "post_characters" ("post_id", "character_id", "is_primary", "sort_order")
            VALUES (p_rec.id, v_char_id, true, 0)
            ON CONFLICT ("post_id", "character_id") DO NOTHING;
          END IF;

          UPDATE "posts"
          SET "series_id" = COALESCE("series_id", v_series_id),
              "primary_character_id" = COALESCE("primary_character_id", v_char_id)
          WHERE "id" = p_rec.id;
        END LOOP;

        -- 3e. Backfill cosplayer_characters.character_id & deduplicate (user_id, character_id)
        FOR cc_rec IN
          SELECT * FROM "cosplayer_characters" ORDER BY "id" ASC
        LOOP
          v_series_id := NULL;
          v_char_id := cc_rec.character_id;

          IF v_char_id IS NULL AND cc_rec.character_name IS NOT NULL AND TRIM(cc_rec.character_name) != '' THEN
            IF cc_rec.series_name IS NOT NULL AND TRIM(cc_rec.series_name) != '' AND LOWER(TRIM(cc_rec.series_name)) != 'original' THEN
              v_series_norm := LOWER(REGEXP_REPLACE(TRIM(cc_rec.series_name), '\\s+', ' ', 'g'));
              SELECT "id" INTO v_series_id FROM "series" WHERE "normalized_name" = v_series_norm AND "deleted_at" IS NULL LIMIT 1;
            END IF;

            v_clean_name := TRIM(cc_rec.character_name);
            v_norm := LOWER(REGEXP_REPLACE(v_clean_name, '\\s+', ' ', 'g'));

            IF v_series_id IS NOT NULL THEN
              SELECT "id" INTO v_char_id FROM "characters"
              WHERE "series_id" = v_series_id AND "normalized_name" = v_norm AND "deleted_at" IS NULL LIMIT 1;
            END IF;

            IF v_char_id IS NULL THEN
              SELECT "id" INTO v_char_id FROM "characters"
              WHERE "normalized_name" = v_norm AND "deleted_at" IS NULL
              ORDER BY CASE WHEN "series_id" IS NULL THEN 1 ELSE 0 END, "id" ASC
              LIMIT 1;
            END IF;

            IF v_char_id IS NULL THEN
              v_slug := TRIM(BOTH '-' FROM REGEXP_REPLACE(LOWER(v_clean_name), '[^a-z0-9]+', '-', 'g'));
              IF v_slug = '' THEN
                v_slug := 'char-' || EXTRACT(EPOCH FROM NOW())::BIGINT::TEXT;
              END IF;
              IF EXISTS (SELECT 1 FROM "characters" WHERE "slug" = v_slug AND "deleted_at" IS NULL) THEN
                v_slug := v_slug || '-' || SUBSTR(MD5(v_norm || COALESCE(v_series_id::text, '')), 1, 5);
              END IF;

              INSERT INTO "characters" (
                "series_id", "slug", "name", "normalized_name", "unaccented_name", "avatar_url"
              ) VALUES (
                v_series_id, v_slug, LEFT(v_clean_name, 160), LEFT(v_norm, 180), LEFT(v_norm, 180), NULLIF(cc_rec.cover_image_url, '')
              ) RETURNING "id" INTO v_char_id;
            END IF;
          END IF;

          IF v_char_id IS NOT NULL THEN
            -- Check if another row for (user_id, v_char_id) already exists
            SELECT "id" INTO dup_rec
            FROM "cosplayer_characters"
            WHERE "user_id" = cc_rec.user_id AND "character_id" = v_char_id AND "id" != cc_rec.id
            LIMIT 1;

            IF dup_rec.id IS NOT NULL THEN
              UPDATE "posts" SET "cosplayer_character_id" = dup_rec.id WHERE "cosplayer_character_id" = cc_rec.id;
              DELETE FROM "cosplayer_characters" WHERE "id" = cc_rec.id;
            ELSE
              UPDATE "cosplayer_characters" SET "character_id" = v_char_id WHERE "id" = cc_rec.id;
            END IF;
          END IF;
        END LOOP;
      END $$;
    `);

    // 4. Reconcile all counters accurately from published & public posts
    await queryRunner.query(`
      UPDATE "series" s
      SET
        "characters_count" = COALESCE((
          SELECT COUNT(*)::int FROM "characters" c
          WHERE c.series_id = s.id AND c.deleted_at IS NULL
        ), 0),
        "posts_count" = COALESCE((
          SELECT COUNT(*)::int FROM "posts" p
          WHERE p.series_id = s.id AND p.deleted_at IS NULL AND p.status = 'published' AND p.is_public = true
        ), 0);
    `);

    await queryRunner.query(`
      UPDATE "characters" c
      SET
        "posts_count" = COALESCE((
          SELECT COUNT(DISTINCT pc.post_id)::int
          FROM "post_characters" pc
          JOIN "posts" p ON p.id = pc.post_id
          WHERE pc.character_id = c.id AND p.deleted_at IS NULL AND p.status = 'published' AND p.is_public = true
        ), 0),
        "cosplayers_count" = COALESCE((
          SELECT COUNT(DISTINCT cc.user_id)::int
          FROM "cosplayer_characters" cc
          WHERE cc.character_id = c.id
        ), 0);
    `);

    await queryRunner.query(`
      UPDATE "cosplayer_characters" cc
      SET
        "albums_count" = COALESCE((
          SELECT COUNT(*)::int FROM "posts" p
          WHERE p.cosplayer_character_id = cc.id AND p.deleted_at IS NULL AND p.status = 'published' AND p.is_public = true
        ), 0),
        "photos_count" = COALESCE((
          SELECT COALESCE(SUM(p.photos_count), 0)::int FROM "posts" p
          WHERE p.cosplayer_character_id = cc.id AND p.deleted_at IS NULL AND p.status = 'published' AND p.is_public = true
        ), 0);
    `);

    await queryRunner.query(`
      UPDATE "cosplayer_profiles" cp
      SET "characters_count" = COALESCE((
        SELECT COUNT(*)::int FROM "cosplayer_characters" cc
        WHERE cc.user_id = cp.user_id
      ), 0);
    `);

    // 5. Reconcile tags.usage_count cleanly from entity_tags
    await queryRunner.query(`
      UPDATE "tags" t
      SET "usage_count" = COALESCE((
        SELECT COUNT(*)::bigint FROM "entity_tags" et
        WHERE et.tag_id = t.id
      ), 0)
      WHERE t.deleted_at IS NULL;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE "cosplayer_characters" SET "character_id" = NULL;
      UPDATE "posts" SET "series_id" = NULL, "primary_character_id" = NULL;
      DELETE FROM "post_characters";
    `);
  }
}
