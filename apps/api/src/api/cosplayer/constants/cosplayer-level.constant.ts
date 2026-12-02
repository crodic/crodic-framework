export interface CosplayerLevelTier {
  level: number;
  minExp: number;
  titleKey: string;
}

export interface AvatarFrameDefinition {
  code: string;
  minLevel: number;
  isAnimated: boolean;
  scaleRatio: number;
  nameKey: string;
}

export const COSPLAYER_LEVEL_TIERS: readonly CosplayerLevelTier[] = [
  { level: 1, minExp: 0, titleKey: 'novice' },
  { level: 2, minExp: 100, titleKey: 'apprentice' },
  { level: 3, minExp: 300, titleKey: 'risingStar' },
  { level: 4, minExp: 650, titleKey: 'artisan' },
  { level: 5, minExp: 1200, titleKey: 'prismWeaver' },
  { level: 6, minExp: 2000, titleKey: 'luminary' },
  { level: 7, minExp: 3200, titleKey: 'papillonAce' },
  { level: 8, minExp: 5000, titleKey: 'grandmaster' },
  { level: 9, minExp: 7500, titleKey: 'mythicIcon' },
  { level: 10, minExp: 11000, titleKey: 'celestialSovereign' },
] as const;

export const AVATAR_FRAMES: readonly AvatarFrameDefinition[] = [
  {
    code: 'lv1_spark',
    minLevel: 1,
    isAnimated: false,
    scaleRatio: 1.24,
    nameKey: 'lv1Spark',
  },
  {
    code: 'lv2_rose',
    minLevel: 2,
    isAnimated: false,
    scaleRatio: 1.26,
    nameKey: 'lv2Rose',
  },
  {
    code: 'lv3_violet',
    minLevel: 3,
    isAnimated: false,
    scaleRatio: 1.28,
    nameKey: 'lv3Violet',
  },
  {
    code: 'lv4_crystal',
    minLevel: 4,
    isAnimated: false,
    scaleRatio: 1.3,
    nameKey: 'lv4Crystal',
  },
  {
    code: 'lv5_prism',
    minLevel: 5,
    isAnimated: false,
    scaleRatio: 1.32,
    nameKey: 'lv5Prism',
  },
  {
    code: 'lv6_chrysalis',
    minLevel: 6,
    isAnimated: true,
    scaleRatio: 1.34,
    nameKey: 'lv6Chrysalis',
  },
  {
    code: 'lv7_papillon',
    minLevel: 7,
    isAnimated: true,
    scaleRatio: 1.36,
    nameKey: 'lv7Papillon',
  },
  {
    code: 'lv8_celestial',
    minLevel: 8,
    isAnimated: true,
    scaleRatio: 1.36,
    nameKey: 'lv8Celestial',
  },
  {
    code: 'lv9_seraph',
    minLevel: 9,
    isAnimated: true,
    scaleRatio: 1.38,
    nameKey: 'lv9Seraph',
  },
  {
    code: 'lv10_sovereign',
    minLevel: 10,
    isAnimated: true,
    scaleRatio: 1.4,
    nameKey: 'lv10Sovereign',
  },
] as const;

export const COSPLAYER_EXP_ACTION = {
  POST_PUBLISH: 'post_publish',
  POST_LIKE: 'post_like',
  FOLLOWER_GAIN: 'follower_gain',
  COSPLAYER_VERIFIED: 'cosplayer_verified',
  FEATURED_WORK: 'featured_work',
  ADMIN_ADJUST: 'admin_adjust',
} as const;

export const COSPLAYER_EXP_POINTS = {
  POST_PUBLISH: 40,
  POST_LIKE: 3,
  FOLLOWER_GAIN: 10,
  COSPLAYER_VERIFIED: 200,
  FEATURED_WORK: 150,
} as const;

export const COSPLAYER_EXP_DAILY_CAPS = {
  POST_PUBLISH_MAX_COUNT: 2,
  POST_LIKE_MAX_POINTS: 100,
} as const;

export function calculateLevelFromExp(exp: number): number {
  const safeExp = Math.max(0, Math.floor(exp));
  let resolvedLevel = 1;
  for (const tier of COSPLAYER_LEVEL_TIERS) {
    if (safeExp >= tier.minExp) {
      resolvedLevel = tier.level;
    }
  }
  return resolvedLevel;
}

export function getNextLevelThreshold(level: number): number | null {
  const next = COSPLAYER_LEVEL_TIERS.find((t) => t.level === level + 1);
  return next ? next.minExp : null;
}

export function getCurrentLevelThreshold(level: number): number {
  const current = COSPLAYER_LEVEL_TIERS.find((t) => t.level === level);
  return current ? current.minExp : 0;
}
