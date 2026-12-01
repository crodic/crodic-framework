export enum ESeriesMediaType {
  ANIME = 'anime',
  GAME = 'game',
  MANGA = 'manga',
  VTUBER = 'vtuber',
  MOVIE = 'movie',
  ORIGINAL = 'original',
  OTHER = 'other',
}

export enum EEntitySafetyRating {
  SAFE = 'safe',
  SENSITIVE = 'sensitive',
  R18 = 'r18',
  R18G = 'r18g',
}

export enum EEntityStatus {
  ACTIVE = 'active',
  PENDING = 'pending',
  MERGED = 'merged',
  BANNED = 'banned',
}

export interface LocalizedWikiContent {
  name?: string;
  summary?: string;
  wiki?: string;
}

export type LocalizedContentMap = {
  vi?: LocalizedWikiContent;
  en?: LocalizedWikiContent;
};
