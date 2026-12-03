"use client";

import { ArrowRight, Award, Calendar, Images, Video } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { PostSummaryResDto } from "@/services/posts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PostMediaPreview } from "@/components/common/post-media-preview";

export function FeaturedAlbum({
  album,
  cosplayerName,
  categoryLabel,
}: {
  album: PostSummaryResDto;
  cosplayerName: string;
  categoryLabel: string;
}) {
  const t = useTranslations("Profile");
  const format = useFormatter();
  const href = `/posts/${encodeURIComponent(String(album.slug || album.id).trim())}`;
  const isVideo =
    album.postType === "video" ||
    album.postType === "reel" ||
    Boolean(album.videoUrl);

  return (
    <article className="border-border bg-card grid overflow-hidden rounded-xl border md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <Link
        href={href}
        className="bg-muted/40 focus-visible:ring-ring relative block overflow-hidden focus-visible:ring-2 focus-visible:ring-inset md:flex md:items-center md:justify-center"
      >
        {album.coverImageUrl && !isVideo && (
          <img
            src={album.coverImageUrl}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 hidden size-full scale-110 object-cover opacity-25 blur-2xl md:block"
          />
        )}
        <PostMediaPreview
          title={album.title}
          coverImageUrl={album.coverImageUrl}
          videoUrl={album.videoUrl}
          isVideo={isVideo}
          fit="natural"
          sizes="(max-width: 768px) 100vw, 50vw"
          priority
          className="relative z-[1] max-h-[70svh]"
        />
        {isVideo && (
          <Badge
            variant="secondary"
            className="absolute top-4 left-4 gap-1 bg-black/75 text-white"
          >
            <Video className="size-3" aria-hidden="true" />
            {t("videoLabel")}
          </Badge>
        )}
      </Link>

      <div className="flex min-w-0 flex-col justify-center gap-5 p-5 sm:p-8 lg:p-10">
        <Badge className="gap-1.5 self-start">
          <Award className="size-3.5" aria-hidden="true" />
          {t("featuredArtwork")}
        </Badge>

        <div className="space-y-3">
          <div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-2 text-xs sm:text-sm">
            {categoryLabel && <span>{categoryLabel}</span>}
            {album.photosCount > 0 && (
              <span className="inline-flex items-center gap-1">
                <Images className="size-3.5" aria-hidden="true" />
                {t("photosCount", { count: album.photosCount })}
              </span>
            )}
            {album.publishedAt && (
              <time
                dateTime={album.publishedAt}
                className="inline-flex items-center gap-1"
              >
                <Calendar className="size-3.5" aria-hidden="true" />
                {format.dateTime(new Date(album.publishedAt), {
                  day: "2-digit",
                  month: "2-digit",
                  year: "numeric",
                })}
              </time>
            )}
          </div>
          <h2 className="text-foreground text-2xl leading-tight font-bold break-words lg:text-3xl">
            <Link href={href} className="hover:text-primary transition-colors">
              {album.title}
            </Link>
          </h2>
          <p className="text-muted-foreground text-sm font-medium">
            {cosplayerName}
          </p>
          {album.caption && (
            <p className="text-muted-foreground line-clamp-4 max-w-prose text-sm leading-relaxed break-words whitespace-pre-line">
              {album.caption}
            </p>
          )}
        </div>

        {album.tagNamesCache?.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {album.tagNamesCache.slice(0, 4).map((tag) => (
              <Badge
                key={tag}
                variant="outline"
                className="max-w-full break-words whitespace-normal"
              >
                #{tag}
              </Badge>
            ))}
          </div>
        )}

        <Button asChild className="self-start">
          <Link href={href}>
            {t("viewAlbum")}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </Button>
      </div>
    </article>
  );
}
