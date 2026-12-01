"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import {
  BadgeCheck,
  Image as ImageIcon,
  Search,
  UserCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { getTags, type TagSummaryResDto } from "@/services/tags";

export function CharactersDirectoryView() {
  const t = useTranslations("Characters");
  const tTags = useTranslations("Tags");
  const locale = useLocale();

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [sortBy, setSortBy] = useState<string>("-usageCount");

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { data, isLoading, isFetchingNextPage, hasNextPage, fetchNextPage } =
    useInfiniteQuery({
      queryKey: ["characters-directory", debouncedSearch, sortBy, locale],
      initialPageParam: 1,
      queryFn: ({ pageParam }) =>
        getTags({
          category: "character",
          search: debouncedSearch || undefined,
          sort: sortBy,
          page: pageParam,
          limit: 24,
          locale,
        }),
      getNextPageParam: (lastPage) => {
        const meta = lastPage.meta;
        if (!meta) return undefined;
        return meta.currentPage < meta.totalPages
          ? meta.currentPage + 1
          : undefined;
      },
    });

  const characters: TagSummaryResDto[] =
    data?.pages.flatMap((page) => page.data || []) ?? [];

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="border-border/70 bg-card flex flex-col gap-4 rounded-xl border p-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <div className="text-primary flex items-center gap-2 text-xs font-semibold tracking-wider uppercase">
            <UserCheck className="size-4" />
            <span>{t("title")}</span>
          </div>
          <h1 className="text-foreground text-2xl font-bold tracking-tight">
            {t("title")}
          </h1>
          <p className="text-muted-foreground max-w-2xl text-sm">
            {t("subtitle")}
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-64">
            <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={t("searchPlaceholder")}
              className="h-9 rounded-md pl-9 text-sm"
            />
          </div>

          <Select value={sortBy} onValueChange={setSortBy}>
            <SelectTrigger className="h-9 w-full rounded-md text-sm sm:w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="-usageCount">{t("sortPopular")}</SelectItem>
              <SelectItem value="-updatedAt">{t("sortRecent")}</SelectItem>
              <SelectItem value="name">{t("sortName")}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Grid */}
      {isLoading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {Array.from({ length: 12 }).map((_, i) => (
            <div
              key={i}
              className="border-border/60 bg-card overflow-hidden rounded-xl border"
            >
              <Skeleton className="aspect-[3/4] w-full rounded-none" />
              <div className="space-y-2 p-3">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : characters.length === 0 ? (
        <div className="border-border/70 bg-card flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-16 text-center">
          <UserCheck className="text-muted-foreground/60 mb-3 size-8" />
          <h2 className="text-foreground text-base font-semibold">
            {t("emptyTitle")}
          </h2>
          <p className="text-muted-foreground mt-1 max-w-md text-sm">
            {t("emptyDesc")}
          </p>
          <Button
            asChild
            variant="outline"
            size="sm"
            className="mt-4 rounded-md"
          >
            <Link href="/tags">{t("browseTags")}</Link>
          </Button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {characters.map((char) => {
              const slug = char.slug || encodeURIComponent(char.name);
              const coverUrl = char.featuredImageUrl || null;
              return (
                <Link
                  key={char.id}
                  href={`/characters/${slug}`}
                  className="group border-border/70 bg-card hover:border-primary/50 flex flex-col overflow-hidden rounded-xl border transition-colors"
                >
                  <div className="bg-muted relative aspect-[3/4] w-full overflow-hidden">
                    {coverUrl ? (
                      <Image
                        src={coverUrl}
                        alt={char.name}
                        fill
                        sizes="(max-width: 640px) 50vw, (max-width: 1024px) 25vw, 16vw"
                        className="object-cover"
                      />
                    ) : (
                      <div className="bg-primary/5 text-primary/60 flex h-full w-full items-center justify-center text-2xl font-bold">
                        {char.name.slice(0, 1).toUpperCase()}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col justify-between gap-1.5 p-3">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-1">
                        <h2 className="text-foreground group-hover:text-primary truncate text-sm font-semibold transition-colors">
                          {char.name}
                        </h2>
                        {char.isOfficial && (
                          <BadgeCheck className="size-3.5 shrink-0 text-sky-500" />
                        )}
                      </div>
                      {char.translatedName &&
                        char.translatedName !== char.name && (
                          <p className="text-muted-foreground truncate text-xs">
                            {char.translatedName}
                          </p>
                        )}
                    </div>

                    <div className="text-muted-foreground flex items-center gap-1 text-xs tabular-nums">
                      <ImageIcon className="size-3.5 shrink-0" />
                      <span>
                        {tTags("postsCount", {
                          count: Number(char.usageCount || 0).toLocaleString(),
                        })}
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>

          {hasNextPage && (
            <div className="flex justify-center pt-2">
              <Button
                variant="outline"
                onClick={() => fetchNextPage()}
                disabled={isFetchingNextPage}
                className="rounded-md"
              >
                {t("loadMore")}
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
