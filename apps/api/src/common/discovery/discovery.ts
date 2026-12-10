import { DataSource } from 'typeorm';
import { AutoIncrementID } from '../types/common.type';

export interface DiscoveryInterest {
  id: string;
  name: string;
  weight: number;
}

/** Infer interests from explicit interactions, with saves weighted above likes. */
export async function loadDiscoveryInterests(
  dataSource: DataSource,
  userId?: AutoIncrementID,
): Promise<DiscoveryInterest[]> {
  if (!userId) return [];
  return dataSource.query(
    `WITH signals AS (
      SELECT post_id, 3 AS weight FROM post_likes WHERE user_id = $1
      UNION ALL
      SELECT DISTINCT ci.post_id, 5 FROM collection_items ci
      JOIN collections c ON c.id = ci.collection_id
      WHERE c.user_id = $1 AND c.deleted_at IS NULL
      UNION ALL
      SELECT p.id, 1 FROM posts p
      JOIN user_follows f ON f.following_id = p.author_id AND f.follower_id = $1
      WHERE p.published_at >= CURRENT_TIMESTAMP - INTERVAL '90 days'
    ), post_tags AS (
      SELECT id AS post_id, copyright_tag_id AS tag_id FROM posts
      UNION
      SELECT id, character_tag_id FROM posts
      UNION
      SELECT entity_id, tag_id FROM entity_tags WHERE entity_type = 'post'
    )
    SELECT t.id::text AS id, t.name, SUM(s.weight)::float AS weight
    FROM signals s
    JOIN posts p ON p.id = s.post_id
    JOIN users u ON u.id = p.author_id AND u.deleted_at IS NULL
    JOIN post_tags pt ON pt.post_id = p.id
    JOIN tags t ON t.id = pt.tag_id
    WHERE p.deleted_at IS NULL AND p.is_public = true AND p.status = 'published'
      AND t.deleted_at IS NULL AND t.status = 'active'
      AND t.category IN ('copyright', 'character')
    GROUP BY t.id, t.name ORDER BY weight DESC, t.id ASC LIMIT 12`,
    [userId],
  );
}

/** Match both canonical post tags and community-assigned tags. Alias is internal. */
export function postMatchesInterest(alias: string, parameter: string): string {
  return `(${alias}.copyright_tag_id = :${parameter}
    OR ${alias}.character_tag_id = :${parameter}
    OR EXISTS (SELECT 1 FROM entity_tags et WHERE et.entity_type = 'post'
      AND et.entity_id = ${alias}.id AND et.tag_id = :${parameter}))`;
}

export function discoveryAffinity(
  interests: DiscoveryInterest[],
  matches: (parameter: string) => string,
): {
  score: string;
  reason: string;
  parameters: Record<string, string | number>;
} {
  const parameters: Record<string, string | number> = {};
  const scores: string[] = [];
  const reasons: string[] = [];
  interests.forEach((interest, index) => {
    const key = `discoveryTag${index}`;
    parameters[key] = interest.id;
    parameters[`${key}Name`] = interest.name;
    // Bound the boost so popularity and freshness can still introduce new interests.
    parameters[`${key}Weight`] = Math.min(interest.weight, 10);
    const match = matches(key);
    scores.push(`CASE WHEN ${match} THEN :${key}Weight ELSE 0 END`);
    reasons.push(`WHEN ${match} THEN :${key}Name`);
  });
  return {
    score: scores.length ? `(${scores.join(' + ')})` : '0',
    reason: reasons.length
      ? `CASE ${reasons.join(' ')} ELSE NULL END`
      : 'NULL::text',
    parameters,
  };
}
