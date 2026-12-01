import { http } from "@/lib/http";
import type { PaginatedResponse } from "@repo/query-builder";

export interface CharacterSeriesBriefDto {
  id: string;
  slug: string;
  name: string;
  posterUrl?: string | null;
}

export interface CharacterSummaryResDto {
  id: string;
  seriesId?: string | null;
  series?: CharacterSeriesBriefDto | null;
  slug: string;
  name: string;
  translatedName?: string | null;
  shortSummary?: string | null;
  avatarUrl?: string | null;
  bannerUrl?: string | null;
  safetyRating: "safe" | "sensitive" | "r18" | "r18g";
  status: "active" | "pending" | "merged" | "banned";
  isOfficial: boolean;
  postsCount: number;
  cosplayersCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CharacterDetailResDto extends CharacterSummaryResDto {
  translations: Record<
    string,
    { name?: string; summary?: string; wiki?: string }
  >;
  aliases: string[];
}

export interface CharacterCosplayerItemDto {
  id: string;
  characterName: string;
  seriesName: string;
  coverImageUrl: string;
  albumsCount: number;
  photosCount: number;
  cosplayer: {
    id: string;
    userId: string;
    slug: string;
    displayName: string;
    avatarUrl: string | null;
    isVerified: boolean;
    roleBadge: string | null;
  };
}

export const getCharacters = async (
  query?: Record<string, any>
): Promise<PaginatedResponse<CharacterSummaryResDto>> => {
  const searchParams = new URLSearchParams();
  if (query) {
    for (const [key, val] of Object.entries(query)) {
      if (val !== undefined && val !== null && val !== "") {
        if (key === "search") {
          searchParams.append("filter[search]", String(val));
        } else if (["seriesId", "safetyRating", "isOfficial"].includes(key)) {
          searchParams.append(`filter[${key}]`, String(val));
        } else {
          searchParams.append(key, String(val));
        }
      }
    }
  }
  const qs = searchParams.toString();
  const { data } = await http.get<PaginatedResponse<CharacterSummaryResDto>>(
    `/api/v1/public/characters${qs ? `?${qs}` : ""}`
  );
  return data;
};

export const getCharacterBySlug = async (
  slug: string,
  locale = "en"
): Promise<CharacterDetailResDto> => {
  const { data } = await http.get<CharacterDetailResDto>(
    `/api/v1/public/characters/${encodeURIComponent(slug)}?locale=${locale}`
  );
  return data;
};

export const getCharacterCosplayersList = async (
  slug: string,
  limit = 24
): Promise<{ items: CharacterCosplayerItemDto[] }> => {
  const { data } = await http.get<{ items: CharacterCosplayerItemDto[] }>(
    `/api/v1/public/characters/${encodeURIComponent(slug)}/cosplayers?limit=${limit}`
  );
  return data;
};
