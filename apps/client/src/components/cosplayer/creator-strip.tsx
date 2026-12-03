"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { CosplayerSummaryResDto } from "@/services/cosplayer";
import { Skeleton } from "@/components/ui/skeleton";

export function CreatorStrip({
  cosplayers,
  isLoading = false,
}: {
  cosplayers: CosplayerSummaryResDto[];
  isLoading?: boolean;
}) {
  const tExplore = useTranslations("Explore");
  const tFeed = useTranslations("Feed");

  if (!isLoading && cosplayers.length === 0) return null;

  return (
    <section className="space-y-3" aria-label={tExplore("featuredCosplayers")}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-foreground text-lg font-bold sm:text-xl">
          {tExplore("featuredCosplayers")}
        </h2>
        <Link
          href="/explore?tab=cosplayers"
          className="text-primary shrink-0 text-sm font-semibold underline-offset-4 hover:underline"
        >
          {tFeed("viewAll")}
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
        {isLoading &&
          Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="flex items-center gap-3 pb-3">
              <Skeleton className="size-12 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1 space-y-2">
                <Skeleton className="h-4 w-4/5" />
                <Skeleton className="h-3 w-2/3" />
              </div>
            </div>
          ))}
        {cosplayers.slice(0, 4).map((cosplayer) => (
          <Link
            key={cosplayer.id}
            href={`/cosplayer/${cosplayer.slug || cosplayer.id}`}
            className="group border-border/70 hover:border-primary flex min-w-0 items-center gap-3 border-b pb-3 transition-colors"
          >
            <div className="bg-muted relative size-12 shrink-0 overflow-hidden rounded-full">
              {cosplayer.avatarUrl ? (
                <Image
                  src={cosplayer.avatarUrl}
                  alt=""
                  fill
                  sizes="48px"
                  className="object-cover"
                />
              ) : (
                <span className="text-primary flex size-full items-center justify-center text-base font-bold">
                  {cosplayer.displayName.slice(0, 1)}
                </span>
              )}
            </div>
            <span className="min-w-0">
              <span className="text-foreground group-hover:text-primary block truncate text-sm font-semibold transition-colors">
                {cosplayer.displayName}
              </span>
              <span className="text-muted-foreground block truncate text-xs">
                {cosplayer.handle}
              </span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
