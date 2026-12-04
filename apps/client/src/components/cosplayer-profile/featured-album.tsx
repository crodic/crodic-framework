"use client";

import { useState } from "react";
import Image from "next/image";
import {
  ArrowRight,
  Award,
  Calendar,
  Eye,
  Heart,
  ImageIcon,
  Images,
  Video,
} from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { PostSummaryResDto } from "@/services/posts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface FeaturedAlbumProps {
  album: PostSummaryResDto;
  cosplayerName: string;
  categoryLabel: string;
}

export function FeaturedAlbum(props: FeaturedAlbumProps) {
  return (
    <FeaturedAlbumCard
      key={`${props.album.id}:${props.album.coverImageUrl}:${props.album.videoUrl}`}
      {...props}
    />
  );
}

function FeaturedAlbumCard({
  album,
  cosplayerName,
  categoryLabel,
}: FeaturedAlbumProps) {
  const t = useTranslations("Profile");
  const format = useFormatter();
  const href = `/posts/${encodeURIComponent(String(album.slug || album.id).trim())}`;
  const isVideo =
    album.postType === "video" ||
    album.postType === "reel" ||
    Boolean(album.videoUrl);

  const [aspectRatio, setAspectRatio] = useState(isVideo ? 16 / 9 : 3 / 4);
  const [coverFailed, setCoverFailed] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);

  const showVideo = isVideo && Boolean(album.videoUrl) && !videoFailed;
  const showImage = Boolean(album.coverImageUrl) && !coverFailed;

  const updateAspectRatio = (width: number, height: number) => {
    if (width > 0 && height > 0) {
      setAspectRatio(Math.min(1.85, Math.max(0.68, width / height)));
    }
  };

  return (
    <article className="border-border bg-card flex flex-col overflow-hidden rounded-xl border md:h-80 md:flex-row lg:h-88">
      <Link
        href={href}
        style={{ aspectRatio }}
        className="bg-muted border-border/50 focus-visible:ring-ring group relative block w-full shrink-0 overflow-hidden border-b focus-visible:ring-2 focus-visible:ring-inset md:h-full md:w-auto md:max-w-[52%] md:border-r md:border-b-0"
      >
        {showVideo ? (
          <video
            src={album.videoUrl!}
            muted
            playsInline
            preload="metadata"
            aria-label={album.title}
            className="pointer-events-none size-full object-cover"
            onLoadedMetadata={(event) => {
              const video = event.currentTarget;
              updateAspectRatio(video.videoWidth, video.videoHeight);
              if (video.duration > 0) {
                video.currentTime = Math.min(0.1, video.duration / 2);
              }
            }}
            onError={() => setVideoFailed(true)}
          />
        ) : showImage ? (
          <Image
            src={album.coverImageUrl!}
            alt={album.title}
            fill
            priority
            sizes="(max-width: 768px) 100vw, 45vw"
            className="object-cover object-top transition-transform duration-300 group-hover:scale-[1.02]"
            onLoad={(event) =>
              updateAspectRatio(
                event.currentTarget.naturalWidth,
                event.currentTarget.naturalHeight
              )
            }
            onError={() => setCoverFailed(true)}
          />
        ) : (
          <div
            className="text-muted-foreground flex size-full items-center justify-center"
            role="img"
            aria-label={album.title}
          >
            {isVideo ? (
              <Video className="size-10" aria-hidden="true" />
            ) : (
              <ImageIcon className="size-10" aria-hidden="true" />
            )}
          </div>
        )}

        {isVideo && (
          <Badge
            variant="secondary"
            className="absolute top-3 left-3 gap-1 bg-black/75 text-white"
          >
            <Video className="size-3" aria-hidden="true" />
            {t("videoLabel")}
          </Badge>
        )}
      </Link>

      <div className="flex min-w-0 flex-1 flex-col justify-between gap-3 p-5 md:p-6 lg:px-8 lg:py-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge className="gap-1.5">
            <Award className="size-3.5" aria-hidden="true" />
            {t("featuredArtwork")}
          </Badge>

          <div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums sm:text-sm">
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
        </div>

        <div className="my-auto space-y-2">
          <h2 className="text-foreground line-clamp-2 text-xl leading-snug font-bold break-words lg:text-2xl">
            <Link href={href} className="hover:text-primary transition-colors">
              {album.title}
            </Link>
          </h2>

          <div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium tabular-nums sm:text-sm">
            <span>{cosplayerName}</span>
            <span aria-hidden="true">•</span>
            <span className="inline-flex items-center gap-1">
              <Eye className="size-3.5" aria-hidden="true" />
              <span>{album.viewsCount ?? 0}</span>
            </span>
            <span aria-hidden="true">•</span>
            <span className="inline-flex items-center gap-1">
              <Heart className="size-3.5" aria-hidden="true" />
              <span>{album.likesCount ?? 0}</span>
            </span>
          </div>

          {album.caption && (
            <p className="text-muted-foreground line-clamp-2 max-w-2xl text-sm leading-relaxed break-words whitespace-pre-line lg:line-clamp-3">
              {album.caption}
            </p>
          )}
        </div>

        <div className="border-border/50 flex flex-wrap items-center justify-between gap-3 border-t pt-3">
          {album.tagNamesCache?.length > 0 && (
            <div className="flex max-h-7 min-w-0 flex-1 flex-wrap gap-1.5 overflow-hidden">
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

          <Button asChild size="sm" className="ml-auto shrink-0">
            <Link href={href}>
              {t("viewAlbum")}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </div>
    </article>
  );
}
