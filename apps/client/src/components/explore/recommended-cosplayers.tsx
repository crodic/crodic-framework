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
    queryFn: () => getSuggestedCosplayers({ limit: 4 }),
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
      className="space-y-4"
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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {isPending
            ? Array.from({ length: 4 }, (_, index) => (
                <Skeleton
                  key={index}
                  className="h-44 rounded-xl motion-reduce:animate-none"
                />
              ))
            : cosplayers.map((cosplayer) => (
                <div
                  key={cosplayer.id}
                  className="border-border flex min-w-0 flex-col gap-3 rounded-xl border p-4"
                >
                  <Link
                    href={`/cosplayer/${cosplayer.slug || cosplayer.id}`}
                    className="group focus-visible:outline-ring flex min-w-0 items-center gap-3 rounded-md focus-visible:outline-2 focus-visible:outline-offset-4"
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
                        <span className="text-primary flex size-full items-center justify-center font-bold">
                          {cosplayer.displayName.slice(0, 1)}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <span className="text-foreground group-hover:text-primary block truncate text-sm font-semibold">
                        {cosplayer.displayName}
                      </span>
                      <span className="text-muted-foreground block truncate text-xs">
                        {cosplayer.handle}
                      </span>
                    </div>
                  </Link>
                  <p className="text-muted-foreground flex-1 text-sm text-pretty">
                    {cosplayer.recommendationTag
                      ? t("recommendationReason", {
                          topic: cosplayer.recommendationTag,
                        })
                      : t("recommendationPopular")}
                  </p>
                  <Button
                    size="sm"
                    variant="outline"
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
                    {follow.isPending && follow.variables === cosplayer.userId
                      ? t("followingCreator")
                      : tFeed("follow")}
                  </Button>
                </div>
              ))}
        </div>
      )}
    </section>
  );
}
