import { http } from "@/lib/http";
import type { PaginatedResponse } from "@repo/query-builder";

export interface CosplayerCharacterResDto {
  id: string;
  userId: string;
  characterName: string;
  seriesName: string;
  characterTagId?: string | null;
  copyrightTagId?: string | null;
  coverFileId?: string | null;
  coverImageUrl: string;
  albumsCount: number;
  photosCount: number;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface CosplayerFeaturedWorkResDto {
  id: string;
  slug: string;
  title: string;
  coverImageUrl: string;
}

export interface CosplayerSummaryResDto {
  featuredWorks?: CosplayerFeaturedWorkResDto[];
  recommendationTag?: string;
  id: string;
  userId: string;
  slug: string;
  displayName: string;
  handle: string;
  roleBadge: string;
  tagline?: string | null;
  avatarUrl?: string | null;
  coverUrl?: string | null;
  locationLabel?: string | null;
  workArea?: string | null;
  isVerified: boolean;
  isCraftingCreator: boolean;
  followersCount: number;
  totalLikesCount: number;
  albumsCount: number;
  charactersCount: number;
  rankingScore: number;
  level?: number;
  exp?: number;
  equippedFrameId?: string | null;
  equippedFrameImageUrl?: string | null;
  equippedFrameScaleRatio?: number | null;
  specialties: string[];
  createdAt: string;
}

export interface CosplayerDetailResDto extends CosplayerSummaryResDto {
  bio?: string | null;
  artisticBio?: string | null;
  cityId?: string | null;
  countryId?: string | null;
  heightCm?: number | null;
  heightLabel?: string | null;
  experienceYearsNum?: number | null;
  experienceLabel?: string | null;
  skills: string[];
  awardsBadges: string[];
  contactEmail?: string | null;
  contactPhone?: string | null;
  facebookUrl?: string | null;
  instagramUrl?: string | null;
  tiktokUrl?: string | null;
  twitterUrl?: string | null;
  followingCount: number;
  collectionsCount: number;
  characters: CosplayerCharacterResDto[];
  role?: string;
  cosplayerRequestPending?: boolean;
  updatedAt: string;
}

export const getCosplayers = async (
  query?: Record<string, any>
): Promise<PaginatedResponse<CosplayerSummaryResDto>> => {
  const searchParams = new URLSearchParams();
  if (query) {
    for (const [key, val] of Object.entries(query)) {
      if (val !== undefined && val !== null) {
        if (key === "search") {
          searchParams.append("filter[search]", String(val));
          searchParams.append("search", String(val));
        } else if (key === "excludeSelf") {
          searchParams.append("filter[excludeSelf]", String(val));
        } else {
          searchParams.append(key, String(val));
        }
      }
    }
  }
  const qs = searchParams.toString();
  const url = `/api/v1/public/cosplayers${qs ? `?${qs}` : ""}`;
  const { data } =
    await http.get<PaginatedResponse<CosplayerSummaryResDto>>(url);
  return data;
};

export const getSuggestedCosplayers = async (query?: {
  limit?: number;
  includeWorks?: boolean;
}): Promise<CosplayerSummaryResDto[]> => {
  const params = new URLSearchParams();
  if (query?.limit !== undefined) params.set("limit", String(query.limit));
  if (query?.includeWorks) params.set("includeWorks", "true");
  const qs = params.size ? `?${params.toString()}` : "";
  const { data } = await http.get<CosplayerSummaryResDto[]>(
    `/api/v1/public/cosplayers/suggested${qs}`
  );
  return data;
};

export const getCosplayerBySlug = async (
  slug: string
): Promise<CosplayerDetailResDto> => {
  const { data } = await http.get<CosplayerDetailResDto>(
    `/api/v1/public/cosplayers/${slug}`
  );
  return data;
};

export const getCosplayerCharacters = async (
  slug: string
): Promise<CosplayerCharacterResDto[]> => {
  const { data } = await http.get<CosplayerCharacterResDto[]>(
    `/api/v1/public/cosplayers/${slug}/characters`
  );
  return data || [];
};

export const getMyCosplayerProfile =
  async (): Promise<CosplayerDetailResDto> => {
    const { data } = await http.get<CosplayerDetailResDto>(
      "/api/v1/cosplayer/me"
    );
    return data;
  };

export const updateMyCosplayerProfile = async (
  payload: Partial<CosplayerDetailResDto>
): Promise<CosplayerDetailResDto> => {
  const { data } = await http.patch<CosplayerDetailResDto>(
    "/api/v1/cosplayer/me",
    payload
  );
  return data;
};

export const requestCosplayerRole =
  async (): Promise<CosplayerDetailResDto> => {
    const { data } = await http.post<CosplayerDetailResDto>(
      "/api/v1/cosplayer/me/request-role"
    );
    return data;
  };

export const uploadMyCover = async (
  file: File
): Promise<{ coverUrl: string }> => {
  const formData = new FormData();
  formData.append("cover", file);
  const { data } = await http.post<{ coverUrl: string }>(
    "/api/v1/cosplayer/me/cover",
    formData
  );
  return data;
};

export const uploadMyAvatar = async (
  file: File
): Promise<{ avatarUrl: string }> => {
  const formData = new FormData();
  formData.append("avatar", file);
  const { data } = await http.post<{ avatarUrl: string }>(
    "/api/v1/cosplayer/me/avatar",
    formData
  );
  return data;
};

export const uploadMyMedia = async (
  file: File,
  folder = "posts",
  watermark = false
): Promise<{
  url: string;
  originalName: string;
  size: number;
  mimeType: string;
}> => {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("folder", folder);
  if (watermark) {
    formData.append("watermark", "true");
  }
  const { data } = await http.post<{
    url: string;
    originalName: string;
    size: number;
    mimeType: string;
  }>("/api/v1/cosplayer/me/upload", formData);
  return data;
};

export const getMyCharacters = async (): Promise<
  CosplayerCharacterResDto[]
> => {
  const { data } = await http.get<CosplayerCharacterResDto[]>(
    "/api/v1/cosplayer/me/characters"
  );
  return data || [];
};

export const addMyCharacter = async (dto: {
  characterName: string;
  seriesName: string;
  coverImageUrl?: string;
}): Promise<CosplayerCharacterResDto> => {
  const { data } = await http.post<CosplayerCharacterResDto>(
    "/api/v1/cosplayer/me/characters",
    dto
  );
  return data;
};

export const updateMyCharacter = async (
  id: string,
  dto: {
    characterName?: string;
    seriesName?: string;
    coverImageUrl?: string;
  }
): Promise<CosplayerCharacterResDto> => {
  const { data } = await http.patch<CosplayerCharacterResDto>(
    `/api/v1/cosplayer/me/characters/${id}`,
    dto
  );
  return data;
};

export const deleteMyCharacter = async (id: string): Promise<void> => {
  await http.delete(`/api/v1/cosplayer/me/characters/${id}`);
};

export interface AvatarFrameInfoDto {
  id: string;
  name: string;
  imageUrl: string;
  scaleRatio: number;
  isActive: boolean;
  sortOrder: number;
  minLevel: number | null;
  unlocked: boolean;
  granted?: boolean;
  grantSource?: string | null;
  expiresAt?: string | null;
  equipped: boolean;
}

export interface CosplayerLevelTierDto {
  level: number;
  minExp: number;
  title?: string;
  titleKey?: string | null;
  frameId?: string | null;
}

export interface CosplayerLevelSummaryResDto {
  level: number;
  maxLevel?: number;
  exp: number;
  title?: string;
  titleKey?: string | null;
  currentLevelExp: number;
  nextLevelExp: number | null;
  progressPercent: number;
  equippedFrameId: string | null;
  tiers?: CosplayerLevelTierDto[];
  frames: AvatarFrameInfoDto[];
}

export interface CosplayerExpLogResDto {
  id: string;
  userId: string;
  action: string;
  points: number;
  referenceId?: string | null;
  revoked: boolean;
  createdAt: string;
}

export const getMyCosplayerLevel =
  async (): Promise<CosplayerLevelSummaryResDto> => {
    const { data } = await http.get<CosplayerLevelSummaryResDto>(
      "/api/v1/cosplayer/me/level"
    );
    return data;
  };

export const equipMyAvatarFrame = async (
  frameId: string | null
): Promise<CosplayerLevelSummaryResDto> => {
  const { data } = await http.put<CosplayerLevelSummaryResDto>(
    "/api/v1/cosplayer/me/frame",
    { frameId }
  );
  return data;
};

export const getMyExpLogs = async (
  limit = 30
): Promise<CosplayerExpLogResDto[]> => {
  const { data } = await http.get<CosplayerExpLogResDto[]>(
    `/api/v1/cosplayer/me/exp-logs?limit=${limit}`
  );
  return data || [];
};
