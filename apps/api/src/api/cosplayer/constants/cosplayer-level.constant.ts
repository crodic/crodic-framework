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
