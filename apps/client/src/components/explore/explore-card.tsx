"use client";

import React, { useState } from "react";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { BadgeCheck, Bookmark, Heart, Play, Video } from "lucide-react";
import { useTranslations } from "next-intl";
import type { PostSummaryResDto } from "@/services/posts";
import { usePostLike } from "@/hooks/use-post-like";
import { motion } from "@/components/ui/motion-primitives";
import { cn } from "@/lib/utils";
import { PostMediaPreview } from "@/components/common/post-media-preview";

interface ExploreCardProps {
  item: PostSummaryResDto;
}

export function ExploreCard({ item }: ExploreCardProps) {
  const t = useTranslations("Explore");
  const { isLiked, likesCount, toggleLike } = usePostLike({
    postId: item.id,
    initialLiked: item.isLikedByCurrentUser,
    initialLikesCount: item.likesCount,
    postSlugOrId: item.slug || item.id,
  });
  const [isBookmarked, setIsBookmarked] = useState(
    item.isSavedByCurrentUser ?? false
  );

  const isVideo =
    item.postType === "video" ||
    item.postType === "reel" ||
    Boolean(item.videoUrl);

  const postSlugOrId = encodeURIComponent(String(item.slug || item.id).trim());
  const authorHandle = item.author.handle.replace("@", "") || item.author.id;

  const handleBookmark = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsBookmarked((prev) => !prev);
  };

  const formattedLikes =
    likesCount >= 1000
      ? `${(likesCount / 1000).toFixed(1)}k`
      : String(likesCount);

  return (
    <div className="group flex cursor-pointer flex-col">
      <div className="w-full">
        <Link
          href={`/posts/${postSlugOrId}`}
          className="bg-muted focus-visible:ring-ring relative block w-full overflow-hidden rounded-xl focus-visible:ring-2"
        >
          <PostMediaPreview
            title={item.title}
            coverImageUrl={item.coverImageUrl}
            videoUrl={item.videoUrl}
            isVideo={isVideo}
            sizes="(max-width: 768px) 50vw, (max-width: 1280px) 33vw, 25vw"
          />
          {isVideo && (
            <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <span className="flex size-11 items-center justify-center rounded-full bg-black/60 text-white">
                <Play className="size-5 fill-current" aria-hidden="true" />
              </span>
            </span>
          )}

          {/* Top-Left Video Short Badge */}
          {isVideo && (
            <div className="absolute top-2 left-2 z-10 flex items-center gap-1 rounded-md bg-black/75 px-2 py-1 text-xs font-medium text-white">
              <Video className="size-3 text-pink-400" />
              <span>Video</span>
            </div>
          )}

          {/* Primary tag */}
          {(item.tagNamesCache?.[0] ||
            item.characterName ||
            item.fandomName) && (
            <span className="absolute right-2 bottom-2 left-2 w-fit max-w-[calc(100%-1rem)] truncate rounded-md bg-black/75 px-2 py-1 text-xs font-medium text-white">
              #
              {item.tagNamesCache?.[0] || item.characterName || item.fandomName}
            </span>
          )}
        </Link>
      </div>

      {/* Line 1: Character / Post Title */}
      <Link href={`/posts/${postSlugOrId}`} className="block">
        <h2 className="text-foreground group-hover:text-primary mt-2 line-clamp-2 text-sm font-semibold transition-colors">
          {item.title}
        </h2>
      </Link>

      {/* Line 2: Author info on left, Like & Bookmark on right */}
      <div className="text-muted-foreground mt-1 flex items-center justify-between gap-2 text-xs">
        {/* Left: Cosplayer Avatar & Name */}
        <Link
          href={`/cosplayer/${authorHandle}`}
          onClick={(e) => e.stopPropagation()}
          className="group/author flex min-w-0 items-center gap-1.5 transition-opacity hover:opacity-85"
        >
          <div className="bg-muted relative size-6 shrink-0 overflow-hidden rounded-full">
            {item.author.avatarUrl ? (
              <Image
                src={item.author.avatarUrl}
                alt={item.author.displayName}
                fill
                sizes="24px"
                className="object-cover"
              />
            ) : (
              <div className="bg-primary/20 text-primary flex size-full items-center justify-center text-xs font-bold">
                {item.author.displayName.slice(0, 1)}
              </div>
            )}
          </div>
          <span className="text-foreground group-hover/author:text-primary truncate text-sm font-medium transition-colors">
            {item.author.displayName}
          </span>
          {item.author.isVerified && (
            <BadgeCheck
              className="size-3 shrink-0 fill-sky-400/20 text-sky-400"
              aria-label={t("verifiedBadge")}
            />
          )}
        </Link>

        {/* Right: Likes & Bookmark with spring micro-interactions */}
        <div className="flex shrink-0 items-center gap-2">
          <motion.button
            type="button"
            onClick={toggleLike}
            whileHover={{ scale: 1.15 }}
            whileTap={{ scale: 0.85 }}
            className="text-foreground inline-flex min-h-10 min-w-10 cursor-pointer items-center justify-center gap-1 rounded-md text-xs font-medium transition-colors select-none hover:text-rose-400"
            aria-label={t("likeArtwork", { title: item.title })}
          >
            <Heart
              className={cn(
                "size-3 transition-colors",
                isLiked ? "fill-rose-500 text-rose-500" : "text-rose-500"
              )}
            />
            <span className="tabular-nums">{formattedLikes}</span>
          </motion.button>

          <motion.button
            type="button"
            onClick={handleBookmark}
            whileHover={{ scale: 1.2 }}
            whileTap={{ scale: 0.85 }}
            className={cn(
              "text-foreground hover:text-primary inline-flex min-h-10 min-w-10 cursor-pointer items-center justify-center transition-colors select-none",
              isBookmarked && "text-primary"
            )}
            aria-label={t("saveArtwork")}
          >
            <Bookmark
              className={cn(
                "size-3.5",
                isBookmarked && "fill-primary text-primary"
              )}
            />
          </motion.button>
        </div>
      </div>
    </div>
  );
}
