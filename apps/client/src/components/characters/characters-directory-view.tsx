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
  Users,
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
import {
  getCharacters,
  type CharacterSummaryResDto,
} from "@/services/characters";

export function CharactersDirectoryView() {
  const t = useTranslations("Characters");
  const tTags = useTranslations("Tags");
  const locale = useLocale();

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [sortBy, setSortBy] = useState<string>("-postsCount");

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
        getCharacters({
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

  const characters: CharacterSummaryResDto[] =
    data?.pages.flatMap((page) => page.data || []) ?? [];

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <header className="space-y-4">
        <div className="space-y-2">
          <h1 className="page-title">{t("title")}</h1>
          <p className="text-muted-foreground max-w-prose text-sm leading-relaxed">
            {t("subtitle")}
          </p>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex w-full max-w-xl items-center">
            <Search
              className="text-muted-foreground pointer-events-none absolute left-3 size-4"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={t("searchPlaceholder")}
              aria-label={t("searchPlaceholder")}
              className="h-11 rounded-lg pl-9 text-sm"
            />
          </div>

          <Select value={sortBy} onValueChange={setSortBy}>
            <SelectTrigger className="h-11 w-full rounded-lg text-sm sm:w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="-postsCount">{t("sortPopular")}</SelectItem>
              <SelectItem value="-createdAt">{t("sortRecent")}</SelectItem>
              <SelectItem value="name">{t("sortName")}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </header>

      {/* Grid */}
      {isLoading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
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
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
            {characters.map((char) => {
              return (
                <Link
                  key={char.id}
                  href={`/characters/${char.slug}`}
                  className="group border-border/70 bg-card hover:border-primary/50 flex flex-col overflow-hidden rounded-xl border transition-colors"
                >
                  <div className="bg-muted relative aspect-[3/4] w-full overflow-hidden">
                    {char.avatarUrl ? (
                      <Image
                        src={char.avatarUrl}
                        alt={char.name}
                        fill
                        sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                        className="object-cover object-top"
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
                      {char.series ? (
                        <p className="text-muted-foreground truncate text-xs">
                          {char.series.name}
                        </p>
                      ) : char.translatedName &&
                        char.translatedName !== char.name ? (
                        <p className="text-muted-foreground truncate text-xs">
                          {char.translatedName}
                        </p>
                      ) : null}
                    </div>

                    <div className="text-muted-foreground flex items-center justify-between gap-2 text-xs tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <ImageIcon className="size-3.5 shrink-0" />
                        {tTags("postsCount", {
                          count: Number(char.postsCount || 0).toLocaleString(),
                        })}
                      </span>
                      {char.cosplayersCount > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <Users className="size-3.5 shrink-0" />
                          {char.cosplayersCount}
                        </span>
                      )}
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
