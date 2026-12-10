"use client";

import React, { useState, useEffect, useMemo } from "react";
import Image from "next/image";
import { Link, useRouter } from "@/i18n/navigation";
import { useSearchParams } from "next/navigation";
import { Check, Loader2, Search, SearchX, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ListError } from "@/components/common/list-error";
import {
  Empty,
  EmptyContent,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import {
  StaggerContainer,
  StaggerItem,
  HoverLiftCard,
} from "@/components/ui/motion-primitives";
import { MasonryGrid } from "@/components/common/masonry-grid";
import { ExploreCard } from "./explore-card";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { getPosts } from "@/services/posts";
import { useAuthStore } from "@/store/use-auth-store";
import { getCosplayers } from "@/services/cosplayer";
import { RecommendedCosplayers } from "./recommended-cosplayers";
import { TrendingTagsBar } from "@/components/feed/trending-tags-bar";
import { useProfile } from "@/hooks/use-profile";

export function ExploreFeed() {
  const t = useTranslations("Explore");
  const tNav = useTranslations("Navigation");
  const tCommon = useTranslations("Common");
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryParam = searchParams.get("q") || "";

  const [searchQuery, setSearchQuery] = useState(queryParam);
  const [activeTab, setActiveTab] = useState<
    "all" | "works" | "cosplayers" | "characters"
  >(searchParams.get("tab") === "cosplayers" ? "cosplayers" : "all");
  useEffect(() => {
    setSearchQuery(queryParam);
  }, [queryParam]);

  useEffect(() => {
    if (searchParams.get("tab") === "cosplayers") {
      setActiveTab("cosplayers");
    }
  }, [searchParams]);

  const handleClearSearch = () => {
    setSearchQuery("");
    router.replace("/explore");
  };

  const isHydrating = useAuthStore((state) => state.isHydrating);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  const { data: currentUser } = useProfile();
  const effectiveSearch = searchQuery;

  const {
    data: postsResponse,
    isLoading: isLoadingPosts,
    isError: isPostsError,
    refetch: refetchPosts,
    fetchNextPage: fetchMorePosts,
    hasNextPage: hasMorePosts,
    isFetchingNextPage: loadingMorePosts,
    isFetchNextPageError: postsNextPageError,
  } = useInfiniteQuery({
    queryKey: [
      "explore-posts",
      effectiveSearch,
      activeTab,
      isAuthenticated,
      currentUser?.id,
    ],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      getPosts({
        search: effectiveSearch || undefined,
        excludeSelf: true,
        sort: effectiveSearch ? undefined : "-discovery",
        page: pageParam,
        limit: 24,
        postType: activeTab === "works" ? "photoset,single" : undefined,
        hasCharacterOrSeries: activeTab === "characters" ? true : undefined,
      }),
    getNextPageParam: (lastPage) => {
      const page = lastPage.meta?.currentPage ?? 1;
      return page < (lastPage.meta?.totalPages ?? 1) ? page + 1 : undefined;
    },
    enabled: !isHydrating && activeTab !== "cosplayers",
  });

  const {
    data: cosplayersResponse,
    isLoading: isLoadingCosplayers,
    isError: isCosplayersError,
    refetch: refetchCosplayers,
    fetchNextPage: fetchMoreCosplayers,
    hasNextPage: hasMoreCosplayers,
    isFetchingNextPage: loadingMoreCosplayers,
    isFetchNextPageError: cosplayersNextPageError,
  } = useInfiniteQuery({
    queryKey: [
      "explore-cosplayers",
      searchQuery,
      isAuthenticated,
      currentUser?.id,
    ],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      getCosplayers({
        search: searchQuery || undefined,
        excludeSelf: true,
        page: pageParam,
        limit: 24,
      }),
    getNextPageParam: (lastPage) => {
      const page = lastPage.meta?.currentPage ?? 1;
      return page < (lastPage.meta?.totalPages ?? 1) ? page + 1 : undefined;
    },
    enabled:
      !isHydrating &&
      (activeTab === "cosplayers" ||
        (activeTab === "all" && Boolean(searchQuery))),
  });

  const filteredItems = useMemo(() => {
    const posts = postsResponse?.pages.flatMap((page) => page.data) ?? [];
    return Array.from(new Map(posts.map((post) => [post.id, post])).values());
  }, [postsResponse]);
  const cosplayers = useMemo(() => {
    const items = cosplayersResponse?.pages.flatMap((page) => page.data) ?? [];
    return Array.from(new Map(items.map((item) => [item.id, item])).values());
  }, [cosplayersResponse]);

  const filterTabs = [
    { id: "all" as const, label: t("tabs.all") },
    { id: "cosplayers" as const, label: t("tabs.cosplayers") },
    { id: "works" as const, label: t("tabs.works") },
    { id: "characters" as const, label: t("tabs.characters") },
  ];

  return (
    <div className="space-y-6">
      <h1 className="page-title">{tNav("explore")}</h1>
      {activeTab === "all" && !searchQuery && (
        <>
          <RecommendedCosplayers />
          <TrendingTagsBar />
        </>
      )}
      {/* Category filters */}
      <div className="space-y-4">
        {/* Category Tabs */}
        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-label={tNav("explore")}
        >
          {filterTabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                aria-pressed={isActive}
                className="filter-button"
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Search Result Announcement Banner */}
      {searchQuery && (
        <div className="border-border/60 bg-muted/20 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs">
          <div className="flex items-center gap-2">
            <Search className="text-primary size-4" />
            <span>
              {t("searchResultsFor", {
                query: searchQuery,
                count:
                  activeTab === "cosplayers"
                    ? cosplayers.length
                    : filteredItems.length,
              })}
            </span>
          </div>
          <button
            type="button"
            onClick={handleClearSearch}
            className="text-primary cursor-pointer font-semibold hover:underline"
          >
            {t("clearSearch")}
          </button>
        </div>
      )}

      {/* 2. MATCHING COSPLAYERS STRIP */}
      {(activeTab === "cosplayers" ||
        (activeTab === "all" &&
          Boolean(searchQuery) &&
          cosplayers.length > 0)) && (
        <section className="space-y-3">
          <h2 className="text-foreground flex items-center gap-2 text-lg font-bold">
            <Users className="text-primary size-4" />
            <span>{t("featuredCosplayers")}</span>
          </h2>

          {isLoadingCosplayers ? (
            <div className="flex min-h-[100px] items-center justify-center">
              <Loader2 className="text-primary size-6 animate-spin" />
            </div>
          ) : isCosplayersError && !cosplayersResponse ? (
            <ListError onRetry={() => void refetchCosplayers()} />
          ) : cosplayers.length > 0 ? (
            <StaggerContainer className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {cosplayers.map((cosplayer) => (
                <StaggerItem key={cosplayer.id}>
                  <HoverLiftCard yOffset={-4}>
                    <Link
                      href={`/cosplayer/${cosplayer.slug || cosplayer.id}`}
                      className="border-border/70 bg-card/60 hover:border-primary/50 group flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition-colors"
                    >
                      <div className="border-border/70 relative size-10 shrink-0 overflow-hidden rounded-full border">
                        {cosplayer.avatarUrl ? (
                          <Image
                            src={cosplayer.avatarUrl}
                            alt={cosplayer.displayName}
                            fill
                            sizes="40px"
                            className="object-cover"
                          />
                        ) : (
                          <div className="bg-primary/20 text-primary flex size-full items-center justify-center font-bold">
                            {cosplayer.displayName.slice(0, 1)}
                          </div>
                        )}
                      </div>
                      <div className="truncate">
                        <div className="flex items-center gap-1">
                          <span className="text-foreground group-hover:text-primary truncate text-xs font-bold transition-colors">
                            {cosplayer.displayName}
                          </span>
                          {cosplayer.isVerified && (
                            <span className="bg-primary/20 text-primary flex size-3 shrink-0 items-center justify-center rounded-full">
                              <Check className="size-2 stroke-[3]" />
                            </span>
                          )}
                        </div>
                        <span className="text-muted-foreground text-xs">
                          {cosplayer.handle}
                        </span>
                      </div>
                    </Link>
                  </HoverLiftCard>
                </StaggerItem>
              ))}
            </StaggerContainer>
          ) : (
            <p className="text-muted-foreground text-xs">{t("noResults")}</p>
          )}
          {hasMoreCosplayers && (
            <div className="flex justify-center pt-4">
              <Button
                variant="outline"
                disabled={loadingMoreCosplayers}
                onClick={() => void fetchMoreCosplayers()}
              >
                {loadingMoreCosplayers && (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                )}
                {loadingMoreCosplayers
                  ? t("loadingMore")
                  : cosplayersNextPageError
                    ? tCommon("retry")
                    : t("loadMore")}
              </Button>
            </div>
          )}
        </section>
      )}

      {/* 3. MAIN EXPLORE GRID */}
      {activeTab !== "cosplayers" && (
        <section className="space-y-4">
          {!searchQuery && (
            <h2 className="text-foreground text-lg font-bold text-balance sm:text-xl">
              {t("discoverWorks")}
            </h2>
          )}
          {isLoadingPosts || isHydrating ? (
            <div
              className="grid grid-cols-2 items-start gap-4 sm:gap-5 md:grid-cols-3 xl:grid-cols-4"
              role="status"
            >
              <span className="sr-only">{tCommon("loading")}</span>
              {Array.from({ length: 8 }, (_, index) => (
                <Skeleton
                  key={index}
                  className={
                    index % 3 === 1
                      ? "aspect-square rounded-xl motion-reduce:animate-none"
                      : "aspect-[3/4] rounded-xl motion-reduce:animate-none"
                  }
                />
              ))}
            </div>
          ) : isPostsError && !postsResponse ? (
            <ListError onRetry={() => void refetchPosts()} />
          ) : filteredItems.length > 0 ? (
            <MasonryGrid>
              {filteredItems.map((item) => (
                <ExploreCard key={item.id} item={item} />
              ))}
            </MasonryGrid>
          ) : (
            <Empty className="border-border gap-4 rounded-xl border">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <SearchX aria-hidden="true" />
                </EmptyMedia>
                <EmptyTitle>{t("noResults")}</EmptyTitle>
              </EmptyHeader>
              {(searchQuery || activeTab !== "all") && (
                <EmptyContent>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setActiveTab("all");
                      handleClearSearch();
                    }}
                  >
                    {t("clearFilter")}
                  </Button>
                </EmptyContent>
              )}
            </Empty>
          )}
          {hasMorePosts && (
            <div className="flex justify-center pt-4">
              <Button
                variant="outline"
                disabled={loadingMorePosts}
                onClick={() => void fetchMorePosts()}
              >
                {loadingMorePosts && (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                )}
                {loadingMorePosts
                  ? t("loadingMore")
                  : postsNextPageError
                    ? tCommon("retry")
                    : t("loadMore")}
              </Button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
