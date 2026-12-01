import React from "react";
import Image from "next/image";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import Layout from "@/components/layouts/layout";
import { BadgeCheck, Image as ImageIcon, Users } from "lucide-react";
import { getSeriesBySlug } from "@/services/series";

const SITE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://kosume.com";

interface SeriesPageProps {
  params: Promise<{ locale: string; slug: string }>;
}

export async function generateMetadata({
  params,
}: SeriesPageProps): Promise<Metadata> {
  const { locale, slug } = await params;

  try {
    const series = await getSeriesBySlug(slug, locale);
    const title = `${series.name} Cosplay & Characters | Kosume`;
    const description =
      series.shortSummary ||
      `Explore ${series.name} characters and cosplay albums on Kosume.`;
    const canonicalUrl = `${SITE_URL}/${locale}/series/${encodeURIComponent(series.slug)}`;
    const canIndex =
      series.status === "active" &&
      series.safetyRating === "safe" &&
      Number(series.postsCount || 0) >= 10 &&
      Boolean(series.shortSummary?.trim()) &&
      Boolean(series.posterUrl?.trim());

    return {
      title,
      description,
      robots: canIndex
        ? { index: true, follow: true }
        : { index: false, follow: true },
      alternates: {
        canonical: canonicalUrl,
        languages: {
          en: `${SITE_URL}/en/series/${encodeURIComponent(series.slug)}`,
          vi: `${SITE_URL}/vi/series/${encodeURIComponent(series.slug)}`,
        },
      },
      openGraph: {
        title,
        description,
        url: canonicalUrl,
        images: series.posterUrl ? [{ url: series.posterUrl }] : [],
        type: "website",
      },
    };
  } catch {
    return {
      title: "Series Not Found | Kosume",
      robots: { index: false, follow: false },
    };
  }
}

export default async function SeriesDetailPage({ params }: SeriesPageProps) {
  const { locale, slug } = await params;
  setRequestLocale(locale);

  let series = null;
  try {
    series = await getSeriesBySlug(slug, locale);
  } catch {
    notFound();
  }

  if (!series) {
    notFound();
  }

  return (
    <Layout>
      <div className="space-y-6">
        <div className="border-border/80 bg-card overflow-hidden rounded-xl border">
          {series.bannerUrl ? (
            <div className="bg-muted relative h-32 w-full sm:h-44">
              <Image
                src={series.bannerUrl}
                alt={series.name}
                fill
                sizes="(max-width: 1024px) 100vw, 1200px"
                className="object-cover"
              />
            </div>
          ) : (
            <div className="from-primary/10 via-primary/5 to-background h-24 bg-gradient-to-r" />
          )}

          <div className="relative -mt-12 flex flex-col gap-5 px-5 pb-5 sm:flex-row sm:items-end sm:px-6 sm:pb-6">
            <div className="border-card bg-muted relative h-28 w-24 shrink-0 overflow-hidden rounded-xl border-4 shadow-md sm:h-32 sm:w-28">
              {series.posterUrl ? (
                <Image
                  src={series.posterUrl}
                  alt={series.name}
                  fill
                  sizes="112px"
                  className="object-cover"
                />
              ) : (
                <div className="bg-primary/10 text-primary flex h-full w-full items-center justify-center text-3xl font-bold">
                  {series.name.slice(0, 1).toUpperCase()}
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-2 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-foreground text-2xl font-bold tracking-tight sm:text-3xl">
                  {series.name}
                </h1>
                {series.isOfficial && (
                  <BadgeCheck className="size-5 shrink-0 text-sky-500" />
                )}
              </div>
              {series.shortSummary && (
                <p className="text-muted-foreground max-w-2xl text-sm">
                  {series.shortSummary}
                </p>
              )}
              <div className="text-muted-foreground flex flex-wrap items-center gap-4 text-xs">
                <span className="inline-flex items-center gap-1.5">
                  <Users className="text-primary size-4" />
                  <strong className="text-foreground tabular-nums">
                    {series.charactersCount}
                  </strong>
                  <span>characters</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ImageIcon className="text-primary size-4" />
                  <strong className="text-foreground tabular-nums">
                    {series.postsCount}
                  </strong>
                  <span>albums</span>
                </span>
              </div>
            </div>
          </div>
        </div>

        <section className="space-y-4">
          <h2 className="text-foreground text-lg font-bold">Characters</h2>
          {series.characters.length === 0 ? (
            <div className="border-border/70 text-muted-foreground rounded-xl border border-dashed p-10 text-center text-sm">
              No characters linked to this series yet.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
              {series.characters.map((char) => (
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
                  <div className="space-y-1 p-3">
                    <h3 className="text-foreground group-hover:text-primary truncate text-sm font-semibold transition-colors">
                      {char.name}
                    </h3>
                    <p className="text-muted-foreground text-xs tabular-nums">
                      {char.postsCount} albums
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </Layout>
  );
}
