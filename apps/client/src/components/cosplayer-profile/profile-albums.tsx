"use client";

import React, { useState } from "react";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { Images, Eye, Calendar, Video } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { PostSummaryResDto } from "@/services/posts";
import { useTranslations } from "next-intl";
import { FeaturedAlbum } from "./featured-album";
import { PostMediaPreview } from "@/components/common/post-media-preview";
import { MasonryGrid } from "@/components/common/masonry-grid";

type FilterKey =
  | "allFilters"
  | "seriesFilter"
  | "generalFilter"
  | "groupFilter"
  | "premiumFilter";

const PROFILE_ALBUM_FILTERS: { id: string; labelKey: FilterKey }[] = [
  { id: "all", labelKey: "allFilters" },
  { id: "series", labelKey: "seriesFilter" },
  { id: "general", labelKey: "generalFilter" },
  { id: "group", labelKey: "groupFilter" },
  { id: "premium", labelKey: "premiumFilter" },
];

interface ProfileAlbumsProps {
  albums: PostSummaryResDto[];
  cosplayerName: string;
  isOwner?: boolean;
}

export function ProfileAlbums({
  albums,
  cosplayerName,
  isOwner = false,
}: ProfileAlbumsProps) {
  const t = useTranslations("Profile");
  const tStudio = useTranslations("Studio");
  const [activeFilter, setActiveFilter] = useState("all");
  const [selectedAlbum, setSelectedAlbum] = useState<PostSummaryResDto | null>(
    null
  );

  const getCategoryLabel = (category?: string) => {
    if (
      category === "series" ||
      category === "general" ||
      category === "group" ||
      category === "premium"
    ) {
      return tStudio(`categories.${category}`);
    }
    return category || "";
  };

  // Only show category filters that exist in the user's albums (if more than 1 category exists)
  const existingCategories = new Set(
    albums.map((a) => a.albumCategory).filter(Boolean)
  );
  const visibleFilters = PROFILE_ALBUM_FILTERS.filter(
    (f) => f.id === "all" || existingCategories.has(f.id)
  );

  const filteredAlbums = albums.filter((album) => {
    if (activeFilter === "all") return true;
    return album.albumCategory === activeFilter;
  });

  const isAllFilter = activeFilter === "all";
  const featuredAlbum =
    isAllFilter && filteredAlbums.length > 0 ? filteredAlbums[0] : null;
  const gridAlbums = featuredAlbum ? filteredAlbums.slice(1) : filteredAlbums;

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* 1. Sub-filter pills (only shown when user has multiple distinct categories) */}
      {visibleFilters.length > 2 && (
        <div className="flex scrollbar-none items-center gap-2 overflow-x-auto pb-2">
          {visibleFilters.map((filter) => {
            const isActive = activeFilter === filter.id;
            return (
              <button
                key={filter.id}
                type="button"
                onClick={() => setActiveFilter(filter.id)}
                className={`rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-all sm:text-sm ${
                  isActive
                    ? "bg-foreground text-background font-semibold shadow-xs"
                    : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground border-border/50 border"
                }`}
              >
                {t(filter.labelKey)}
              </button>
            );
          })}
        </div>
      )}

      {featuredAlbum && (
        <FeaturedAlbum
          album={featuredAlbum}
          cosplayerName={cosplayerName}
          categoryLabel={getCategoryLabel(featuredAlbum.albumCategory)}
        />
      )}

      {/* 3. Responsive Album Grid */}
      {gridAlbums.length > 0 && (
        <div className="space-y-4">
          {featuredAlbum && (
            <h3 className="text-muted-foreground text-sm font-bold tracking-wider uppercase">
              {t("allAlbumsTab") || "Bộ sưu tập"}
            </h3>
          )}
          <MasonryGrid className="lg:grid-cols-4">
            {gridAlbums.map((album) => {
              return (
                <Link
                  key={album.id}
                  href={`/posts/${encodeURIComponent(String(album.slug || album.id).trim())}`}
                  className="group flex cursor-pointer flex-col space-y-2 rounded-xl transition-all duration-300"
                >
                  <div className="bg-muted relative w-full overflow-hidden rounded-xl">
                    <PostMediaPreview
                      title={album.title}
                      coverImageUrl={album.coverImageUrl}
                      videoUrl={album.videoUrl}
                      isVideo={
                        album.postType === "video" ||
                        album.postType === "reel" ||
                        Boolean(album.videoUrl)
                      }
                      sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw"
                    />
                    {(album.postType === "video" ||
                      album.postType === "reel" ||
                      Boolean(album.videoUrl)) && (
                      <Badge
                        variant="secondary"
                        className="absolute top-2 left-2 gap-1 bg-black/75 text-white"
                      >
                        <Video className="size-3" aria-hidden="true" />
                        {t("videoLabel")}
                      </Badge>
                    )}

                    {/* Gradient Overlay on Bottom */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

                    {/* Sub-thumb preview in corner (for multi-image albums) */}
                    {album.collagePreviewUrls &&
                      album.collagePreviewUrls.length > 0 && (
                        <div className="border-background absolute bottom-2.5 left-2.5 size-10 overflow-hidden rounded-lg border-2 shadow-md sm:size-12">
                          <Image
                            src={
                              album.collagePreviewUrls[0] || album.coverImageUrl
                            }
                            alt="Preview thumbnail"
                            fill
                            sizes="48px"
                            className="object-cover"
                          />
                        </div>
                      )}

                    {/* Photos Count Badge */}
                    <div className="absolute top-2.5 right-2.5 z-10">
                      <Badge
                        variant="secondary"
                        className="flex items-center gap-1 rounded-md border-white/10 bg-black/60 px-2 py-0.5 text-xs font-medium text-white backdrop-blur-md"
                      >
                        <Images className="size-3" />
                        <span>
                          {t("photosCount", { count: album.photosCount })}
                        </span>
                      </Badge>
                    </div>

                    {/* Hover overlay hint */}
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/25 opacity-0 transition-opacity group-hover:opacity-100">
                      <span className="bg-background/90 text-foreground inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold shadow-lg backdrop-blur-md">
                        <Eye className="text-primary size-3.5" />
                        {t("viewAlbum")}
                      </span>
                    </div>
                  </div>

                  {/* Title & Metadata */}
                  <div className="space-y-0.5 px-1">
                    <h3 className="text-foreground group-hover:text-primary line-clamp-1 text-xs font-bold transition-colors sm:text-sm">
                      {album.title}
                    </h3>
                    <div className="text-muted-foreground flex items-center justify-between text-xs">
                      <span className="truncate">
                        {getCategoryLabel(album.albumCategory)}
                      </span>
                      <span
                        className="flex shrink-0 items-center gap-1"
                        suppressHydrationWarning
                      >
                        <Calendar className="size-3" />
                        {album.publishedAt
                          ? new Date(album.publishedAt).toLocaleDateString()
                          : ""}
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </MasonryGrid>
        </div>
      )}

      {filteredAlbums.length === 0 && (
        <div className="border-border/70 flex flex-col items-center rounded-xl border px-5 py-10 text-center sm:py-14">
          <Images className="text-primary mb-3 size-8" aria-hidden="true" />
          <p className="text-foreground text-base font-semibold">
            {isOwner ? t("startPortfolio") : t("emptyAlbums")}
          </p>
          {isOwner && (
            <>
              <p className="text-muted-foreground mt-1 max-w-md text-sm">
                {t("startPortfolioDescription")}
              </p>
              <Link
                href="/upload"
                className="bg-primary text-primary-foreground hover:bg-primary/90 mt-5 inline-flex min-h-11 items-center rounded-lg px-5 text-sm font-semibold transition-colors"
              >
                {t("uploadFirstAlbum")}
              </Link>
            </>
          )}
        </div>
      )}

      {/* Album Preview Lightbox Modal */}
      <Dialog
        open={Boolean(selectedAlbum)}
        onOpenChange={(open) => !open && setSelectedAlbum(null)}
      >
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>{selectedAlbum?.title}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-muted-foreground text-sm">
              {selectedAlbum?.caption}
            </p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {selectedAlbum?.collagePreviewUrls?.map((url, idx) => (
                <div
                  key={idx}
                  className="bg-muted relative aspect-[3/4] overflow-hidden rounded-xl"
                >
                  <Image
                    src={url}
                    alt={selectedAlbum?.title || ""}
                    fill
                    sizes="(max-width: 768px) 50vw, 33vw"
                    className="object-cover"
                  />
                </div>
              ))}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
