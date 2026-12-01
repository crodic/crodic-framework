"use client";

import React, { useState } from "react";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  BadgeCheck,
  BookOpen,
  Eye,
  GitBranch,
  Image as ImageIcon,
  Search,
  Share2,
  ShieldBan,
  UserCheck,
  Users,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  getCharacterCosplayers,
  getTagHref,
  muteTag,
  unmuteTag,
  type TagDetailResDto,
  type TagEncyclopediaResDto,
} from "@/services/tags";
import { TagCategoryBadge } from "@/components/tags/tag-category-badge";
import { TagSafetyBadge } from "@/components/tags/tag-safety-badge";
import { TagEncyclopediaView } from "@/components/tags/tag-encyclopedia-view";
import { TagArtworksGrid } from "@/components/tags/tag-artworks-grid";
import { TagHierarchyTree } from "@/components/tags/tag-hierarchy-tree";
import { TagHoverCard } from "@/components/tags/tag-hover-card";
import { useAuthStore } from "@/store/use-auth-store";

interface CharacterDetailViewProps {
  character: TagDetailResDto;
  wiki: TagEncyclopediaResDto | null;
}

export function CharacterDetailView({
  character,
  wiki,
}: CharacterDetailViewProps) {
  const t = useTranslations("Tags");
  const tChar = useTranslations("Characters");
  const locale = useLocale();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  const initialTab = searchParams.get("tab") || "artworks";
  const [activeTab, setActiveTab] = useState(initialTab);
  const [isMuted, setIsMuted] = useState(
    character.isMutedByCurrentUser ?? false
  );
  const [artworksCount, setArtworksCount] = useState<number | null>(null);
  const displayArtworksCount =
    artworksCount !== null ? artworksCount : Number(character.usageCount || 0);

  const { data: cosplayersData, isLoading: isLoadingCosplayers } = useQuery({
    queryKey: ["character-cosplayers", character.slug],
    queryFn: () => getCharacterCosplayers(character.slug, 24),
    staleTime: 60 * 1000,
  });

  const cosplayers = cosplayersData?.items ?? [];

  const muteMutation = useMutation({
    mutationFn: async () => {
      if (!isAuthenticated) {
        toast.error("Vui lòng đăng nhập để sử dụng tính năng ẩn tag.");
        return;
      }
      if (isMuted) {
        await unmuteTag(character.id);
        setIsMuted(false);
        toast.success(t("mute.unmutedSuccess", { tag: character.name }));
      } else {
        await muteTag(character.id);
        setIsMuted(true);
        toast.success(t("mute.mutedSuccess", { tag: character.name }));
      }
      queryClient.invalidateQueries({
        queryKey: ["tag-detail", character.slug],
      });
    },
    onError: (err: any) => {
      toast.error(
        err?.response?.data?.message || "Thao tác thất bại. Vui lòng thử lại!"
      );
    },
  });

  const handleShare = () => {
    if (typeof window !== "undefined") {
      navigator.clipboard.writeText(window.location.href);
      toast.success("Đã sao chép liên kết vào bộ nhớ tạm!");
    }
  };

  const totalDagRelations =
    (character.graph?.parents?.length || 0) +
    (character.graph?.children?.length || 0) +
    (character.graph?.related?.length || 0) +
    (character.graph?.disambiguations?.length || 0);

  return (
    <div className="space-y-6">
      {/* 1. Breadcrumb navigation */}
      <nav
        aria-label="Breadcrumb"
        className="text-muted-foreground flex items-center gap-1.5 text-xs"
      >
        <Link
          href="/characters"
          className="hover:text-primary transition-colors"
        >
          {tChar("title")}
        </Link>
        <span>/</span>
        {character.graph?.parents?.[0] && (
          <>
            <Link
              href={getTagHref(character.graph.parents[0])}
              className="hover:text-primary transition-colors"
            >
              {character.graph.parents[0].name}
            </Link>
            <span>/</span>
          </>
        )}
        <span className="text-foreground truncate font-semibold">
          {character.name}
        </span>
      </nav>

      {/* 2. Hero Header Card */}
      <div className="border-border/80 bg-card relative overflow-hidden rounded-xl border shadow-2xs">
        <div className="from-primary/10 via-primary/5 to-background h-24 bg-gradient-to-r" />

        <div className="relative -mt-12 flex flex-col gap-5 px-6 pb-6 sm:flex-row sm:items-end">
          {/* Avatar / Featured Image */}
          <div className="border-card bg-muted relative size-24 shrink-0 overflow-hidden rounded-xl border-4 shadow-md sm:size-28">
            {character.featuredImageUrl ? (
              <Image
                src={character.featuredImageUrl}
                alt={character.name}
                fill
                sizes="112px"
                className="object-cover"
              />
            ) : (
              <div className="bg-primary/10 text-primary flex h-full w-full items-center justify-center text-3xl font-bold">
                {character.name.slice(0, 1).toUpperCase()}
              </div>
            )}
          </div>

          {/* Info Column */}
          <div className="min-w-0 flex-1 space-y-2 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-foreground text-2xl font-bold tracking-tight sm:text-3xl">
                {character.name}
              </h1>
              {character.isOfficial && (
                <BadgeCheck className="size-5 shrink-0 text-sky-500" />
              )}
              <TagCategoryBadge category={character.category} />
              <TagSafetyBadge safetyRating={character.safetyRating} />
            </div>

            {character.translatedName &&
              character.translatedName !== character.name && (
                <p className="text-muted-foreground text-sm font-medium">
                  {character.translatedName}
                </p>
              )}

            {/* Parent Series Chips */}
            {character.graph?.parents && character.graph.parents.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-muted-foreground font-medium">
                  {tChar("seriesLabel")}:
                </span>
                {character.graph.parents.map((p) => {
                  const pSlug = p.slug || encodeURIComponent(p.name);
                  return (
                    <TagHoverCard key={p.id} slugOrName={pSlug}>
                      <Link
                        href={getTagHref(p)}
                        className="bg-muted/60 border-border/70 hover:border-primary/50 hover:text-primary text-foreground inline-flex items-center gap-1 rounded-md border px-2.5 py-0.5 font-semibold transition-colors"
                      >
                        <span>{p.name}</span>
                      </Link>
                    </TagHoverCard>
                  );
                })}
              </div>
            )}

            {/* Aliases */}
            {character.aliases && character.aliases.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1 text-xs">
                <span className="text-muted-foreground font-medium">
                  {t("aliases")}:
                </span>
                {character.aliases.map((al) => (
                  <span
                    key={al.id}
                    className="bg-muted/40 border-border/60 text-muted-foreground rounded-md border px-2 py-0.5 text-[11px]"
                  >
                    {al.aliasName}
                  </span>
                ))}
              </div>
            )}

            {/* Stats Row */}
            <div className="text-muted-foreground flex flex-wrap items-center gap-4 pt-2 text-xs">
              <div className="flex items-center gap-1.5">
                <ImageIcon className="text-primary size-4" />
                <span className="text-foreground font-bold tabular-nums">
                  {t("postsCount", {
                    count: displayArtworksCount.toLocaleString(),
                  })}
                </span>
              </div>

              {cosplayers.length > 0 && (
                <>
                  <span className="text-muted-foreground/40">•</span>
                  <div className="flex items-center gap-1.5">
                    <Users className="text-primary size-4" />
                    <span className="text-foreground font-bold tabular-nums">
                      {tChar("cosplayersCount", {
                        count: cosplayers.length.toLocaleString(),
                      })}
                    </span>
                  </div>
                </>
              )}

              {wiki && (
                <>
                  <span className="text-muted-foreground/40">•</span>
                  <div className="flex items-center gap-1.5">
                    <Eye className="size-4 text-violet-500" />
                    <span className="text-foreground font-bold tabular-nums">
                      {t("viewsCount", {
                        count: wiki.viewCount.toLocaleString(),
                      })}
                    </span>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Action Buttons Toolbar */}
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:self-start">
            <Button
              variant="outline"
              size="sm"
              onClick={handleShare}
              className="cursor-pointer gap-1.5 rounded-md text-xs font-semibold shadow-2xs"
            >
              <Share2 className="size-3.5" />
              <span>Chia sẻ</span>
            </Button>

            <Button
              variant={isMuted ? "secondary" : "outline"}
              size="sm"
              onClick={() => muteMutation.mutate()}
              disabled={muteMutation.isPending}
              className="cursor-pointer gap-1.5 rounded-md text-xs font-semibold shadow-2xs"
            >
              <ShieldBan
                className={
                  isMuted
                    ? "size-3.5 text-rose-500"
                    : "text-muted-foreground size-3.5"
                }
              />
              <span>{isMuted ? t("mute.unmuteTag") : t("mute.muteTag")}</span>
            </Button>

            <Button
              asChild
              variant="default"
              size="sm"
              className="gap-1.5 rounded-md text-xs font-semibold shadow-xs"
            >
              <Link href={`/explore?q=${encodeURIComponent(character.name)}`}>
                <Search className="size-3.5" />
                <span>Tìm kiếm</span>
              </Link>
            </Button>
          </div>
        </div>
      </div>

      {/* 3. Main Content Tabs */}
      <Tabs
        value={activeTab}
        onValueChange={setActiveTab}
        className="w-full space-y-6"
      >
        <div className="w-full [scrollbar-width:none] overflow-x-auto">
          <TabsList className="border-border/70 bg-muted/40 inline-flex h-10 w-max min-w-full items-center justify-start rounded-xl border p-1 sm:w-fit sm:min-w-0">
            <TabsTrigger
              value="artworks"
              className="shrink-0 gap-2 rounded-md px-3.5 text-xs font-semibold sm:px-4"
            >
              <ImageIcon className="size-3.5" />
              <span>{t("tabArtworks")}</span>
              <span className="bg-background/80 rounded-md px-1.5 py-0.5 text-[10px] font-bold tabular-nums">
                {displayArtworksCount}
              </span>
            </TabsTrigger>

            <TabsTrigger
              value="cosplayers"
              className="shrink-0 gap-2 rounded-md px-3.5 text-xs font-semibold sm:px-4"
            >
              <UserCheck className="size-3.5" />
              <span>{tChar("tabCosplayers")}</span>
              {cosplayers.length > 0 && (
                <span className="bg-background/80 rounded-md px-1.5 py-0.5 text-[10px] font-bold tabular-nums">
                  {cosplayers.length}
                </span>
              )}
            </TabsTrigger>

            <TabsTrigger
              value="wiki"
              className="shrink-0 gap-2 rounded-md px-3.5 text-xs font-semibold sm:px-4"
            >
              <BookOpen className="size-3.5" />
              <span>{t("tabWiki")}</span>
            </TabsTrigger>

            <TabsTrigger
              value="hierarchy"
              className="shrink-0 gap-2 rounded-md px-3.5 text-xs font-semibold sm:px-4"
            >
              <GitBranch className="size-3.5" />
              <span>{t("tabHierarchy")}</span>
              {totalDagRelations > 0 && (
                <span className="bg-background/80 rounded-md px-1.5 py-0.5 text-[10px] font-bold tabular-nums">
                  {totalDagRelations}
                </span>
              )}
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="artworks" className="mt-0 outline-none">
          <TagArtworksGrid
            tagId={character.id}
            tagName={character.name}
            onCountLoaded={setArtworksCount}
          />
        </TabsContent>

        <TabsContent value="cosplayers" className="mt-0 outline-none">
          {isLoadingCosplayers ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="border-border/70 bg-card h-28 animate-pulse rounded-xl border"
                />
              ))}
            </div>
          ) : cosplayers.length === 0 ? (
            <div className="border-border/70 bg-card flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-14 text-center">
              <Users className="text-muted-foreground/60 mb-3 size-8" />
              <h2 className="text-foreground text-base font-semibold">
                {tChar("noCosplayersTitle")}
              </h2>
              <p className="text-muted-foreground mt-1 max-w-md text-sm">
                {tChar("noCosplayersDesc")}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <h2 className="text-foreground text-base font-semibold">
                {tChar("cosplayersSectionTitle", { name: character.name })}
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {cosplayers.map((item) => (
                  <Link
                    key={item.id}
                    href={`/cosplayers/${item.cosplayer.slug}`}
                    className="group border-border/70 bg-card hover:border-primary/50 flex items-center gap-3.5 rounded-xl border p-4 transition-colors"
                  >
                    <Avatar className="size-12 shrink-0">
                      {item.cosplayer.avatarUrl && (
                        <AvatarImage
                          src={item.cosplayer.avatarUrl}
                          alt={item.cosplayer.displayName}
                        />
                      )}
                      <AvatarFallback>
                        {item.cosplayer.displayName.slice(0, 1).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-foreground group-hover:text-primary truncate text-sm font-semibold transition-colors">
                          {item.cosplayer.displayName}
                        </span>
                        {item.cosplayer.isVerified && (
                          <BadgeCheck className="size-4 shrink-0 text-sky-500" />
                        )}
                      </div>
                      <p className="text-muted-foreground truncate text-xs">
                        {item.seriesName || character.name}
                      </p>
                      <div className="text-muted-foreground flex items-center gap-2 text-xs tabular-nums">
                        <span>
                          {tChar("albumsLabel", {
                            count: item.albumsCount.toLocaleString(),
                          })}
                        </span>
                        <span>•</span>
                        <span>
                          {tChar("photosLabel", {
                            count: item.photosCount.toLocaleString(),
                          })}
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </TabsContent>

        <TabsContent value="wiki" className="mt-0 outline-none">
          <TagEncyclopediaView
            tagId={character.id}
            tagName={character.name}
            wiki={wiki}
          />
        </TabsContent>

        <TabsContent value="hierarchy" className="mt-0 outline-none">
          <TagHierarchyTree graph={character.graph} tagName={character.name} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
