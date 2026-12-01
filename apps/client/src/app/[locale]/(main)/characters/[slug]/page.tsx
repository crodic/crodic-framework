import React from "react";
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getTagBySlug, getTagEncyclopedia } from "@/services/tags";
import { CharacterDetailView } from "@/components/characters/character-detail-view";

const SITE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://kosume.com";

interface CharacterPageProps {
  params: Promise<{ locale: string; slug: string }>;
}

function isIndexableCharacter(tag: {
  status?: string;
  safetyRating?: string;
  usageCount?: number;
  shortSummary?: string | null;
  featuredImageUrl?: string | null;
}) {
  return (
    tag.status === "active" &&
    tag.safetyRating === "safe" &&
    Number(tag.usageCount || 0) >= 10 &&
    Boolean(tag.shortSummary?.trim()) &&
    Boolean(tag.featuredImageUrl?.trim())
  );
}

export async function generateMetadata({
  params,
}: CharacterPageProps): Promise<Metadata> {
  const { locale, slug } = await params;

  try {
    const tag = await getTagBySlug(slug, locale);
    const t = await getTranslations({ locale, namespace: "Characters" });

    const seriesName = tag.graph?.parents?.[0]?.name;
    const title = seriesName
      ? `${tag.name} (${seriesName}) Cosplay | Kosume`
      : `${tag.name} Cosplay | Kosume`;
    const description =
      tag.shortSummary ||
      `${tag.name} cosplay albums, cosplayers, and wiki on Kosume. ${t("metaDescription")}`;
    const canonicalUrl = `${SITE_URL}/${locale}/characters/${encodeURIComponent(tag.slug)}`;
    const canIndex = isIndexableCharacter(tag);

    return {
      title,
      description,
      robots: canIndex
        ? { index: true, follow: true }
        : { index: false, follow: true },
      alternates: {
        canonical: canonicalUrl,
        languages: {
          en: `${SITE_URL}/en/characters/${encodeURIComponent(tag.slug)}`,
          vi: `${SITE_URL}/vi/characters/${encodeURIComponent(tag.slug)}`,
        },
      },
      openGraph: {
        title,
        description,
        url: canonicalUrl,
        images: tag.featuredImageUrl ? [{ url: tag.featuredImageUrl }] : [],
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

  let character = null;
  try {
    character = await getTagBySlug(slug, locale);
  } catch {
    notFound();
  }

  if (!character) {
    notFound();
  }

  if (character.category !== "character") {
    permanentRedirect(`/${locale}/tags/${encodeURIComponent(character.slug)}`);
  }

  let wiki = null;
  try {
    wiki = await getTagEncyclopedia(slug, locale, true);
  } catch {
    wiki = null;
  }

  const seriesName = character.graph?.parents?.[0]?.name;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: character.name,
    alternateName: character.translatedName || undefined,
    description: character.shortSummary || undefined,
    image: character.featuredImageUrl || undefined,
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
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <CharacterDetailView character={character} wiki={wiki} />
    </div>
  );
}
