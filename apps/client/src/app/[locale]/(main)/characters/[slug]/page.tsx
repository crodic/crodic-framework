import React, { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import Layout from "@/components/layouts/layout";
import { getCharacterBySlug } from "@/services/characters";
import { CharacterDetailView } from "@/components/characters/character-detail-view";

const SITE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://kosume.com";

interface CharacterPageProps {
  params: Promise<{ locale: string; slug: string }>;
}

function isIndexableCharacter(char: {
  status?: string;
  safetyRating?: string;
  postsCount?: number;
  shortSummary?: string | null;
  avatarUrl?: string | null;
}) {
  return (
    char.status === "active" &&
    char.safetyRating === "safe" &&
    Number(char.postsCount || 0) >= 10 &&
    Boolean(char.shortSummary?.trim()) &&
    Boolean(char.avatarUrl?.trim())
  );
}

export async function generateMetadata({
  params,
}: CharacterPageProps): Promise<Metadata> {
  const { locale, slug } = await params;

  try {
    const character = await getCharacterBySlug(slug, locale);
    const t = await getTranslations({ locale, namespace: "Characters" });

    const seriesName = character.series?.name;
    const title = seriesName
      ? `${character.name} (${seriesName}) Cosplay | Kosume`
      : `${character.name} Cosplay | Kosume`;
    const description =
      character.shortSummary ||
      `${character.name} cosplay albums, cosplayers, and wiki on Kosume. ${t("metaDescription")}`;
    const canonicalUrl = `${SITE_URL}/${locale}/characters/${encodeURIComponent(character.slug)}`;
    const canIndex = isIndexableCharacter(character);

    return {
      title,
      description,
      robots: canIndex
        ? { index: true, follow: true }
        : { index: false, follow: true },
      alternates: {
        canonical: canonicalUrl,
        languages: {
          en: `${SITE_URL}/en/characters/${encodeURIComponent(character.slug)}`,
          vi: `${SITE_URL}/vi/characters/${encodeURIComponent(character.slug)}`,
        },
      },
      openGraph: {
        title,
        description,
        url: canonicalUrl,
        images: character.avatarUrl ? [{ url: character.avatarUrl }] : [],
        type: "profile",
      },
    };
  } catch {
    return {
      title: "Character Not Found | Kosume",
      robots: { index: false, follow: false },
    };
  }
}

export default async function CharacterDetailPage({
  params,
}: CharacterPageProps) {
  const { locale, slug } = await params;
  setRequestLocale(locale);

  let character = null;
  try {
    character = await getCharacterBySlug(slug, locale);
  } catch {
    notFound();
  }

  if (!character) {
    notFound();
  }

  const seriesName = character.series?.name;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: character.name,
    alternateName: character.translatedName || undefined,
    description: character.shortSummary || undefined,
    image: character.avatarUrl || undefined,
    url: `${SITE_URL}/${locale}/characters/${encodeURIComponent(character.slug)}`,
    ...(seriesName
      ? {
          subjectOf: {
            "@type": "CreativeWork",
            name: seriesName,
          },
        }
      : {}),
  };

  return (
    <Layout>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <Suspense
        fallback={
          <div className="space-y-6">
            <div className="bg-muted/40 h-36 w-full animate-pulse rounded-xl" />
            <div className="bg-muted/30 h-10 w-64 animate-pulse rounded-xl" />
            <div className="bg-muted/20 h-96 w-full animate-pulse rounded-xl" />
          </div>
        }
      >
        <CharacterDetailView character={character} />
      </Suspense>
    </Layout>
  );
}
