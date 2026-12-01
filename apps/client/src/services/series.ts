import { http } from "@/lib/http";
import type { PaginatedResponse } from "@repo/query-builder";

export interface SeriesCharacterBriefDto {
  id: string;
  slug: string;
  name: string;
  translatedName?: string | null;
  avatarUrl?: string | null;
  postsCount: number;
  cosplayersCount: number;
}

export interface SeriesSummaryResDto {
  id: string;
  slug: string;
  name: string;
  translatedName?: string | null;
  shortSummary?: string | null;
  mediaType:
    "anime" | "game" | "manga" | "vtuber" | "movie" | "original" | "other";
  posterUrl?: string | null;
  bannerUrl?: string | null;
  safetyRating: "safe" | "sensitive" | "r18" | "r18g";
  status: "active" | "pending" | "merged" | "banned";
  isOfficial: boolean;
  charactersCount: number;
  postsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface SeriesDetailResDto extends SeriesSummaryResDto {
  translations: Record<
    string,
    { name?: string; summary?: string; wiki?: string }
  >;
  aliases: string[];
  characters: SeriesCharacterBriefDto[];
}

export const getSeriesList = async (
  query?: Record<string, any>
): Promise<PaginatedResponse<SeriesSummaryResDto>> => {
  const searchParams = new URLSearchParams();
  if (query) {
    for (const [key, val] of Object.entries(query)) {
      if (val !== undefined && val !== null && val !== "") {
        if (key === "search") {
          searchParams.append("filter[search]", String(val));
        } else if (["mediaType", "safetyRating", "isOfficial"].includes(key)) {
          searchParams.append(`filter[${key}]`, String(val));
        } else {
          searchParams.append(key, String(val));
        }
      }
    }
  }
  const qs = searchParams.toString();
  const { data } = await http.get<PaginatedResponse<SeriesSummaryResDto>>(
    `/api/v1/public/series${qs ? `?${qs}` : ""}`
  );
  return data;
};

export const getSeriesBySlug = async (
  slug: string,
  locale = "en"
): Promise<SeriesDetailResDto> => {
  const { data } = await http.get<SeriesDetailResDto>(
    `/api/v1/public/series/${encodeURIComponent(slug)}?locale=${locale}`
  );
  return data;
};
