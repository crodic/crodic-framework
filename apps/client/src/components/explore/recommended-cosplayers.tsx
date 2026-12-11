"use client";

import Image from "next/image";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Link, useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ListError } from "@/components/common/list-error";
import { getSuggestedCosplayers } from "@/services/cosplayer";
import { toggleFollow } from "@/services/social";
import { useAuthStore } from "@/store/use-auth-store";
import { useProfile } from "@/hooks/use-profile";

export function RecommendedCosplayers() {
  const t = useTranslations("Explore");
  const tFeed = useTranslations("Feed");
  const tCosplayer = useTranslations("CosplayerProfile");
  const router = useRouter();
  const queryClient = useQueryClient();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const isHydrating = useAuthStore((state) => state.isHydrating);
  const { data: user, isPending: isProfilePending } = useProfile();
  const {
    data: cosplayers = [],
    isPending,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["explore-recommended-cosplayers", isAuthenticated, user?.id],
    queryFn: () => getSuggestedCosplayers({ limit: 4, includeWorks: true }),
    enabled: !isHydrating && (!isAuthenticated || !isProfilePending),
  });
  const follow = useMutation({
    mutationFn: toggleFollow,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["explore-recommended-cosplayers"],
        }),
        queryClient.invalidateQueries({ queryKey: ["suggested-cosplayers"] }),
        queryClient.invalidateQueries({ queryKey: ["following-feed-posts"] }),
        queryClient.invalidateQueries({ queryKey: ["explore-posts"] }),
      ]);
    },
    onError: () => toast.error(tCosplayer("followError")),
  });

  if (!isPending && !isError && cosplayers.length === 0) return null;

  return (
    <section
      className="@container space-y-4"
      aria-labelledby="recommended-cosplayers-title"
    >
      <div className="space-y-1">
        <h2
          id="recommended-cosplayers-title"
          className="text-foreground text-lg font-bold text-balance sm:text-xl"
        >
          {isAuthenticated
            ? t("recommendedCosplayers")
            : t("featuredCosplayers")}
        </h2>
        <p className="text-muted-foreground text-sm text-pretty">
          {t("recommendationsDescription")}
        </p>
      </div>
      {isError ? (
        <ListError onRetry={() => void refetch()} />
      ) : (
        <div className="grid grid-cols-1 gap-4 @min-[30rem]:grid-cols-2 @min-[60rem]:grid-cols-4">
          {isPending
            ? Array.from({ length: 4 }, (_, index) => (
                <Skeleton
                  key={index}
                  className="h-44 rounded-lg motion-reduce:animate-none"
                />
              ))
            : cosplayers.map((cosplayer) => {
                const works = cosplayer.featuredWorks?.slice(0, 3) ?? [];
                const profileHref = `/cosplayer/${cosplayer.slug || cosplayer.id}`;
                return (
                  <article
                    key={cosplayer.id}
                    className="border-border/60 flex min-w-0 flex-col gap-3 rounded-xl border p-3"
                  >
                    <div className="flex min-w-0 items-center justify-between gap-2">
                      <Link
                        href={profileHref}
                        className="group focus-visible:outline-ring flex min-w-0 items-center gap-2 rounded-md focus-visible:outline-2 focus-visible:outline-offset-4"
                      >
                        <div className="bg-muted relative size-9 shrink-0 overflow-hidden rounded-full">
                          {cosplayer.avatarUrl ? (
                            <Image
                              src={cosplayer.avatarUrl}
                              alt=""
                              fill
                              sizes="36px"
                              className="object-cover"
                            />
                          ) : (
                            <span className="text-primary flex size-full items-center justify-center text-sm font-bold">
                              {cosplayer.displayName.slice(0, 1)}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-foreground group-hover:text-primary truncate text-sm font-semibold">
                            {cosplayer.displayName}
                          </h3>
                          <span className="text-muted-foreground block truncate text-xs">
                            {cosplayer.handle}
                          </span>
                        </div>
                      </Link>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-11 shrink-0 rounded-lg px-3 text-xs sm:h-9"
                        disabled={follow.isPending}
                        aria-label={t("followCreator", {
                          name: cosplayer.displayName,
                        })}
                        onClick={() => {
                          if (!isAuthenticated) {
                            router.push("/auth/login?from=/explore");
                            return;
                          }
                          follow.mutate(cosplayer.userId);
                        }}
                      >
                        {follow.isPending &&
                        follow.variables === cosplayer.userId
                          ? t("followingCreator")
                          : tFeed("follow")}
                      </Button>
                    </div>
                    {works.length > 0 ? (
                      <div className="grid grid-cols-3 gap-1.5">
                        {works.map((work) => (
                          <Link
                            key={work.id}
                            href={`/posts/${encodeURIComponent(work.slug || work.id)}`}
                            title={work.title}
                            className="bg-muted/20 focus-visible:ring-ring relative block aspect-square min-w-0 overflow-hidden rounded-md focus-visible:ring-2 focus-visible:ring-offset-2"
                          >
                            <Image
                              src={work.coverImageUrl}
                              alt={work.title}
                              fill
                              sizes="(min-width: 480px) 160px, 33vw"
                              className="object-cover object-top"
                            />
                          </Link>
                        ))}
                      </div>
                    ) : (
                      <div className="bg-muted/40 text-muted-foreground flex h-24 items-center justify-center rounded-md px-3 text-center text-xs">
                        {t("noPublicWorks")}
                      </div>
                    )}
                    {cosplayer.recommendationTag && (
                      <p
                        className="text-muted-foreground truncate text-xs"
                        title={t("recommendationReason", {
                          topic: cosplayer.recommendationTag,
                        })}
                      >
                        {t("recommendationReason", {
                          topic: cosplayer.recommendationTag,
                        })}
                      </p>
                    )}
                    {works.length === 0 && (
                      <Link
                        href={profileHref}
                        className="text-muted-foreground hover:text-primary focus-visible:outline-ring w-fit rounded-sm text-xs font-medium underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4"
                      >
                        {t("viewCreatorWorks", { name: cosplayer.displayName })}
                      </Link>
                    )}
                  </article>
                );
              })}
        </div>
      )}
    </section>
  );
}
